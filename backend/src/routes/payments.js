const express = require("express");
const db = require("../db");
const { auth, requireRole, resolveGym, requireGym } = require("../middleware/auth");
const { parsePagination, pageMeta } = require("../utils/pagination");
const membersRoute = require("./members");
const r = express.Router();
r.use(auth, resolveGym, requireGym);

r.get("/", (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  const cond = ["p.gym_id = ?"], params = [req.gymId];
  if (req.query.member_id) { cond.push("p.member_id = ?"); params.push(Number(req.query.member_id)); }
  if (req.query.method) { cond.push("p.method = ?"); params.push(req.query.method); }
  if (req.query.from) { cond.push("p.payment_date >= ?"); params.push(req.query.from); }
  if (req.query.to) { cond.push("p.payment_date <= ?"); params.push(req.query.to); }
  if (req.query.settlement_status) { cond.push("p.settlement_status = ?"); params.push(req.query.settlement_status); }
  const where = "WHERE " + cond.join(" AND ");
  const total = db.prepare(`SELECT COUNT(*) c FROM payments p ${where}`).get(...params).c;
  const sum = db.prepare(`SELECT COALESCE(SUM(amount),0) s FROM payments p ${where}`).get(...params).s;
  const rows = db.prepare(`SELECT p.*, m.full_name AS member_name FROM payments p
    JOIN members m ON m.id = p.member_id ${where} ORDER BY p.payment_date DESC, p.id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
  res.json({ data: rows, meta: { ...pageMeta(total, page, limit), total_amount: sum } });
});

// Record a payment with settlement: partial payments leave a balance;
// when cumulative cycle payments reach the fee, status becomes "settled".
r.post("/", requireRole("super_admin", "gym_admin", "staff"), (req, res) => {
  const { member_id, amount, payment_date, method, notes } = req.body || {};
  if (!member_id || !(Number(amount) > 0)) return res.status(400).json({ error: "member_id and positive amount required" });
  const member = db.prepare("SELECT * FROM members WHERE id = ? AND gym_id = ?").get(member_id, req.gymId);
  if (!member) return res.status(404).json({ error: "Member not found in this gym" });
  const payment = membersRoute.recordPayment(member, {
    amount: Number(amount), payment_date: payment_date || new Date().toISOString().slice(0, 10),
    method: method || "cash", notes: notes || null }, req.user);
  const { withSettlement } = require("../utils/settlement");
  res.status(201).json({ payment, member: withSettlement(db.prepare("SELECT * FROM members WHERE id = ?").get(member.id)) });
});
r.get("/:id", (req, res) => {
  const p = db.prepare("SELECT p.*, m.full_name AS member_name FROM payments p JOIN members m ON m.id=p.member_id WHERE p.id=? AND p.gym_id=?").get(req.params.id, req.gymId);
  if (!p) return res.status(404).json({ error: "Payment not found" });
  res.json(p);
});
r.delete("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  db.prepare("DELETE FROM payments WHERE id = ? AND gym_id = ?").run(req.params.id, req.gymId);
  res.json({ ok: true });
});
module.exports = r;
