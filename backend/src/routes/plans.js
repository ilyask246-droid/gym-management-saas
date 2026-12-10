const express = require("express");
const db = require("../db");
const { auth, requireRole, resolveGym, requireGym } = require("../middleware/auth");
const r = express.Router();
r.use(auth, resolveGym, requireGym);
r.get("/", (req, res) => res.json({ data: db.prepare("SELECT * FROM membership_plans WHERE gym_id = ? ORDER BY price").all(req.gymId) }));
r.post("/", requireRole("super_admin", "gym_admin"), (req, res) => {
  const { name, duration_days, price } = req.body || {};
  if (!name) return res.status(400).json({ error: "name required" });
  const p = db.prepare("INSERT INTO membership_plans (gym_id, name, duration_days, price) VALUES (?,?,?,?)")
    .run(req.gymId, name, Number(duration_days) || 30, Number(price) || 0);
  res.status(201).json(db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(p.lastInsertRowid));
});
r.put("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  const cur = db.prepare("SELECT * FROM membership_plans WHERE id = ? AND gym_id = ?").get(req.params.id, req.gymId);
  if (!cur) return res.status(404).json({ error: "Plan not found" });
  db.prepare("UPDATE membership_plans SET name=?, duration_days=?, price=? WHERE id=?")
    .run(req.body.name ?? cur.name, Number(req.body.duration_days ?? cur.duration_days), Number(req.body.price ?? cur.price), cur.id);
  res.json(db.prepare("SELECT * FROM membership_plans WHERE id = ?").get(cur.id));
});
r.delete("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  db.prepare("DELETE FROM membership_plans WHERE id = ? AND gym_id = ?").run(req.params.id, req.gymId);
  res.json({ ok: true });
});
module.exports = r;
