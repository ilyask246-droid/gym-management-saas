const express = require("express");
const db = require("../db");
const { auth, requireRole, resolveGym, requireGym } = require("../middleware/auth");
const { parsePagination, pageMeta } = require("../utils/pagination");
const { withSettlement } = require("../utils/settlement");
const { logAudit, diffAndLog } = require("../utils/audit");
const r = express.Router();
r.use(auth, resolveGym, requireGym);

function addDays(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function getMember(id, gymId) {
  return db.prepare(`SELECT m.*, p.name AS plan_name FROM members m
    LEFT JOIN membership_plans p ON p.id = m.plan_id WHERE m.id = ? AND m.gym_id = ?`).get(id, gymId);
}

// List members (column/row table data) with server-side pagination + filters.
r.get("/", (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const cond = ["m.gym_id = ?"], params = [req.gymId];
  if (req.query.status) { cond.push("m.status = ?"); params.push(req.query.status); }
  if (req.query.plan_id) { cond.push("m.plan_id = ?"); params.push(Number(req.query.plan_id)); }
  if (req.query.search) {
    cond.push("(m.full_name LIKE ? OR m.email LIKE ? OR m.phone LIKE ?)");
    const s = "%" + req.query.search + "%"; params.push(s, s, s);
  }
  if (req.query.from) { cond.push("m.join_date >= ?"); params.push(req.query.from); }
  if (req.query.to) { cond.push("m.join_date <= ?"); params.push(req.query.to); }
  const where = "WHERE " + cond.join(" AND ");
  const total = db.prepare(`SELECT COUNT(*) c FROM members m ${where}`).get(...params).c;
  const rows = db.prepare(`SELECT m.*, p.name AS plan_name FROM members m
    LEFT JOIN membership_plans p ON p.id = m.plan_id ${where}
    ORDER BY m.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset);
  res.json({ data: rows.map(withSettlement), meta: pageMeta(total, page, limit) });
});

// Member onboarding: join date + plan drive fee, cycle and next due date.
r.post("/", requireRole("super_admin", "gym_admin", "staff"), (req, res) => {
  const b = req.body || {};
  if (!b.full_name) return res.status(400).json({ error: "full_name required" });
  const join = b.join_date || new Date().toISOString().slice(0, 10);
  let plan = null;
  if (b.plan_id) plan = db.prepare("SELECT * FROM membership_plans WHERE id = ? AND gym_id = ?").get(b.plan_id, req.gymId);
  const duration = plan ? plan.duration_days : 30;
  const fee = b.fee_amount !== undefined ? Number(b.fee_amount) : (plan ? plan.price : 0);
  const nextDue = b.next_due_date || addDays(join, duration);
  const ins = db.prepare(`INSERT INTO members
    (gym_id, plan_id, full_name, email, phone, gender, date_of_birth, address,
     emergency_contact_name, emergency_contact_phone, join_date, cycle_start_date,
     fee_amount, fee_paid_date, next_due_date, status, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
    req.gymId, b.plan_id || null, b.full_name, b.email || null, b.phone || null,
    b.gender || null, b.date_of_birth || null, b.address || null,
    b.emergency_contact_name || null, b.emergency_contact_phone || null,
    join, join, fee, b.fee_paid_date || null, nextDue, b.status || "active", b.notes || null);
  const member = getMember(ins.lastInsertRowid, req.gymId);
  logAudit({ gym_id: req.gymId, member_id: member.id, action: "create", new_value: member.full_name, user: req.user });
  // Optional initial payment at onboarding (fee paid on join date).
  if (Number(b.initial_payment) > 0) {
    recordPayment(member, { amount: Number(b.initial_payment), payment_date: b.fee_paid_date || join, method: b.payment_method || "cash" }, req.user);
  }
  res.status(201).json(withSettlement(getMember(member.id, req.gymId)));
});

r.get("/:id", (req, res) => {
  const m = getMember(req.params.id, req.gymId);
  if (!m) return res.status(404).json({ error: "Member not found in this gym" });
  const payments = db.prepare("SELECT * FROM payments WHERE member_id = ? ORDER BY payment_date DESC, id DESC").all(m.id);
  res.json({ ...withSettlement(m), payments });
});

// Admin edit: every changed field is written to audit_logs (old -> new, who, when).
r.put("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  const cur = getMember(req.params.id, req.gymId);
  if (!cur) return res.status(404).json({ error: "Member not found in this gym" });
  const fields = ["full_name","email","phone","gender","date_of_birth","address",
    "emergency_contact_name","emergency_contact_phone","plan_id","join_date",
    "fee_amount","fee_paid_date","next_due_date","status","notes"];
  const next = { ...cur };
  fields.forEach(f => { if (req.body[f] !== undefined) next[f] = req.body[f]; });
  db.prepare(`UPDATE members SET full_name=?,email=?,phone=?,gender=?,date_of_birth=?,address=?,
    emergency_contact_name=?,emergency_contact_phone=?,plan_id=?,join_date=?,fee_amount=?,
    fee_paid_date=?,next_due_date=?,status=?,notes=?,updated_at=datetime('now') WHERE id=? AND gym_id=?`)
    .run(next.full_name, next.email, next.phone, next.gender, next.date_of_birth, next.address,
      next.emergency_contact_name, next.emergency_contact_phone, next.plan_id, next.join_date,
      Number(next.fee_amount), next.fee_paid_date, next.next_due_date, next.status, next.notes, cur.id, req.gymId);
  const updated = getMember(cur.id, req.gymId);
  const changes = diffAndLog(cur, updated, req.user);
  res.json({ ...withSettlement(updated), changes });
});

r.delete("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  const cur = getMember(req.params.id, req.gymId);
  if (!cur) return res.status(404).json({ error: "Member not found" });
  db.prepare("UPDATE members SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(cur.id);
  logAudit({ gym_id: req.gymId, member_id: cur.id, action: "status_change", field_name: "status", old_value: cur.status, new_value: "cancelled", user: req.user });
  res.json({ ok: true });
});

// Renew: start a new billing cycle from the payment date.
r.post("/:id/renew", requireRole("super_admin", "gym_admin", "staff"), (req, res) => {
  const cur = getMember(req.params.id, req.gymId);
  if (!cur) return res.status(404).json({ error: "Member not found" });
  const plan = cur.plan_id ? db.prepare("SELECT * FROM membership_plans WHERE id=?").get(cur.plan_id) : null;
  const start = req.body.start_date || new Date().toISOString().slice(0, 10);
  const fee = req.body.fee_amount !== undefined ? Number(req.body.fee_amount) : (plan ? plan.price : cur.fee_amount);
  const nextDue = addDays(start, plan ? plan.duration_days : 30);
  db.prepare("UPDATE members SET cycle_start_date=?, next_due_date=?, fee_amount=?, status='active', fee_paid_date=?, updated_at=datetime('now') WHERE id=?")
    .run(start, nextDue, fee, start, cur.id);
  logAudit({ gym_id: req.gymId, member_id: cur.id, action: "renew", field_name: "next_due_date", old_value: cur.next_due_date, new_value: nextDue, user: req.user });
  if (Number(req.body.amount) > 0)
    recordPayment(getMember(cur.id, req.gymId), { amount: Number(req.body.amount), payment_date: start, method: req.body.method || "cash" }, req.user);
  res.json(withSettlement(getMember(cur.id, req.gymId)));
});

// History block: full audit trail for this member, newest first.
r.get("/:id/history", (req, res) => {
  const m = getMember(req.params.id, req.gymId);
  if (!m) return res.status(404).json({ error: "Member not found in this gym" });
  const { page, limit, offset } = parsePagination(req);
  const total = db.prepare("SELECT COUNT(*) c FROM audit_logs WHERE member_id = ?").get(m.id).c;
  const rows = db.prepare("SELECT * FROM audit_logs WHERE member_id = ? ORDER BY id DESC LIMIT ? OFFSET ?").all(m.id, limit, offset);
  res.json({ data: rows, meta: pageMeta(total, page, limit) });
});
r.get("/:id/payments", (req, res) => {
  const m = getMember(req.params.id, req.gymId);
  if (!m) return res.status(404).json({ error: "Member not found in this gym" });
  res.json({ data: db.prepare("SELECT * FROM payments WHERE member_id = ? ORDER BY payment_date DESC, id DESC").all(m.id) });
});

// Shared settlement-aware payment recorder (also used by payments route via require cycle-safe export).
function recordPayment(member, { amount, payment_date, method = "cash", notes = null }, user) {
  const invoice = "INV-" + member.gym_id + "-" + Date.now().toString(36).toUpperCase() + "-" + member.id;
  const ins = db.prepare(`INSERT INTO payments
    (gym_id, member_id, invoice_no, amount, payment_date, method, period_from, period_to, notes, recorded_by)
    VALUES (?,?,?,?,?,?,?,?,?,?)`).run(member.gym_id, member.id, invoice, amount, payment_date, method,
    member.cycle_start_date, member.next_due_date, notes, user ? user.id : null);
  // Recompute settlement AFTER insert, then stamp the payment row.
  const { computeSettlement } = require("../utils/settlement");
  const s = computeSettlement(member);
  db.prepare("UPDATE payments SET balance_after = ?, settlement_status = ? WHERE id = ?")
    .run(s.balance_due, s.balance_due === 0 ? "settled" : "partial", ins.lastInsertRowid);
  if (s.balance_due === 0)
    db.prepare("UPDATE members SET fee_paid_date = ? WHERE id = ?").run(payment_date, member.id);
  logAudit({ gym_id: member.gym_id, member_id: member.id, action: "payment",
    field_name: "payment", new_value: `${amount} via ${method} on ${payment_date} (${invoice}) balance_after=${s.balance_due}`, user });
  return db.prepare("SELECT * FROM payments WHERE id = ?").get(ins.lastInsertRowid);
}
// Bulk import (real-gym onboarding): POST { rows: [{full_name, email, phone, plan_name|plan_id, join_date, fee_amount, ...}] }
// Use members-import-template.csv as the column guide. Each imported member gets a create audit entry.
r.post("/import", requireRole("super_admin", "gym_admin"), (req, res) => {
  const rows = (req.body && req.body.rows) || [];
  if (!Array.isArray(rows) || rows.length === 0) return res.status(400).json({ error: "rows[] required" });
  let imported = 0; const errors = [];
  const tx = db.transaction(() => {
    rows.forEach((b, i) => {
      if (!b.full_name) { errors.push({ row: i + 1, error: "full_name missing" }); return; }
      let plan = null;
      if (b.plan_id) plan = db.prepare("SELECT * FROM membership_plans WHERE id=? AND gym_id=?").get(b.plan_id, req.gymId);
      if (!plan && b.plan_name) plan = db.prepare("SELECT * FROM membership_plans WHERE gym_id=? AND name=?").get(req.gymId, b.plan_name);
      const join = b.join_date || new Date().toISOString().slice(0, 10);
      const fee = b.fee_amount !== undefined && b.fee_amount !== "" ? Number(b.fee_amount) : (plan ? plan.price : 0);
      const nextDue = b.next_due_date || addDays(join, plan ? plan.duration_days : 30);
      const ins = db.prepare(`INSERT INTO members (gym_id,plan_id,full_name,email,phone,gender,address,emergency_contact_name,emergency_contact_phone,join_date,cycle_start_date,fee_amount,fee_paid_date,next_due_date,status,notes)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(req.gymId, plan ? plan.id : null, b.full_name, b.email || null, b.phone || null, b.gender || null, b.address || null,
        b.emergency_contact_name || null, b.emergency_contact_phone || null, join, join, fee, b.fee_paid_date || null, nextDue, b.status || "active", b.notes || null);
      logAudit({ gym_id: req.gymId, member_id: ins.lastInsertRowid, action: "create", new_value: "Imported: " + b.full_name, user: req.user });
      imported++;
    });
  });
  tx(); res.status(201).json({ imported, errors });
});
r.recordPayment = recordPayment;
module.exports = r;
