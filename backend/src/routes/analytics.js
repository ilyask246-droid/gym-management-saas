const express = require("express");
const db = require("../db");
const { auth, resolveGym, requireGym } = require("../middleware/auth");
const { withSettlement } = require("../utils/settlement");
const r = express.Router();
r.use(auth, resolveGym, requireGym);

r.get("/overview", (req, res) => {
  const g = req.gymId;
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = today.slice(0, 8) + "01";
  const one = (sql, ...p) => db.prepare(sql).get(...p);
  const members = db.prepare("SELECT * FROM members WHERE gym_id = ?").all(g).map(withSettlement);
  res.json({
    total_members: members.length,
    active_members: members.filter(m => m.status === "active").length,
    expired_members: members.filter(m => m.status === "expired").length,
    frozen_members: members.filter(m => m.status === "frozen").length,
    total_revenue: one("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE gym_id=?", g).s,
    revenue_this_month: one("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE gym_id=? AND payment_date>=?", g, monthStart).s,
    new_joins_this_month: one("SELECT COUNT(*) c FROM members WHERE gym_id=? AND join_date>=?", g, monthStart).c,
    expiring_in_7_days: members.filter(m => m.status === "active" && m.next_due_date >= today && m.next_due_date <= new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)).length,
    overdue_count: members.filter(m => m.is_overdue).length,
    outstanding_balance: Math.round(members.reduce((s, m) => s + m.balance_due, 0) * 100) / 100,
    settled_count: members.filter(m => m.settlement_status === "settled").length,
    partial_count: members.filter(m => m.settlement_status === "partial").length,
  });
});
r.get("/revenue-by-month", (req, res) => {
  res.json({ data: db.prepare(`SELECT strftime('%Y-%m', payment_date) AS month, SUM(amount) AS revenue, COUNT(*) AS payments
    FROM payments WHERE gym_id = ? GROUP BY month ORDER BY month`).all(req.gymId) });
});
r.get("/joins-by-month", (req, res) => {
  res.json({ data: db.prepare(`SELECT strftime('%Y-%m', join_date) AS month, COUNT(*) AS joins
    FROM members WHERE gym_id = ? GROUP BY month ORDER BY month`).all(req.gymId) });
});
r.get("/plan-distribution", (req, res) => {
  res.json({ data: db.prepare(`SELECT COALESCE(p.name,'No plan') AS plan, COUNT(*) AS members
    FROM members m LEFT JOIN membership_plans p ON p.id = m.plan_id
    WHERE m.gym_id = ? GROUP BY plan ORDER BY members DESC`).all(req.gymId) });
});
r.get("/expiring", (req, res) => {
  const days = Math.min(90, Math.max(1, parseInt(req.query.days, 10) || 7));
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  const rows = db.prepare("SELECT * FROM members WHERE gym_id=? AND status='active' AND next_due_date BETWEEN ? AND ? ORDER BY next_due_date")
    .all(req.gymId, today, until);
  res.json({ data: rows.map(withSettlement) });
});
r.get("/overdue", (req, res) => {
  const rows = db.prepare("SELECT * FROM members WHERE gym_id=? AND status != 'cancelled'").all(req.gymId).map(withSettlement);
  res.json({ data: rows.filter(m => m.is_overdue) });
});
// Finance summary: revenue by method + recent payments.
r.get("/finance", (req, res) => {
  const g = req.gymId; const today = new Date().toISOString().slice(0, 10);
  res.json({
    revenue_today: db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE gym_id=? AND payment_date=?").get(g, today).s,
    revenue_this_month: db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE gym_id=? AND payment_date>=?").get(g, today.slice(0, 8) + "01").s,
    revenue_total: db.prepare("SELECT COALESCE(SUM(amount),0) s FROM payments WHERE gym_id=?").get(g).s,
    by_method: db.prepare("SELECT method, SUM(amount) AS total, COUNT(*) AS count FROM payments WHERE gym_id=? GROUP BY method").all(g),
    recent_payments: db.prepare(`SELECT p.*, m.full_name AS member_name FROM payments p JOIN members m ON m.id=p.member_id
      WHERE p.gym_id=? ORDER BY p.id DESC LIMIT 10`).all(g),
  });
});
module.exports = r;
