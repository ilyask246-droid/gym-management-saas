const express = require("express");
const db = require("../db");
const { auth, requireRole, resolveGym } = require("../middleware/auth");
const { parsePagination, pageMeta } = require("../utils/pagination");
const r = express.Router();
r.use(auth, resolveGym);

r.get("/", (req, res) => {
  const { page, limit, offset } = parsePagination(req);
  let where = "", params = [];
  if (req.user.role !== "super_admin") { where = "WHERE g.id = ?"; params = [req.user.gym_id]; }
  const total = db.prepare(`SELECT COUNT(*) c FROM gyms g ${where}`).get(...params).c;
  const rows = db.prepare(`SELECT g.*,
    (SELECT COUNT(*) FROM members m WHERE m.gym_id = g.id) AS total_members,
    (SELECT COUNT(*) FROM members m WHERE m.gym_id = g.id AND m.status='active') AS active_members,
    (SELECT COALESCE(SUM(amount),0) FROM payments p WHERE p.gym_id = g.id) AS total_revenue
    FROM gyms g ${where} ORDER BY g.id LIMIT ? OFFSET ?`).all(...params, limit, offset);
  res.json({ data: rows, meta: pageMeta(total, page, limit) });
});
r.post("/", requireRole("super_admin"), (req, res) => {
  const { name, owner_name, email, phone, address, city, plan_tier } = req.body || {};
  if (!name) return res.status(400).json({ error: "name required" });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36);
  const g = db.prepare("INSERT INTO gyms (name, slug, owner_name, email, phone, address, city, plan_tier) VALUES (?,?,?,?,?,?,?,?)")
    .run(name, slug, owner_name || null, email || null, phone || null, address || null, city || null, plan_tier || "starter");
  res.status(201).json(db.prepare("SELECT * FROM gyms WHERE id = ?").get(g.lastInsertRowid));
});
r.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  if (req.user.role !== "super_admin" && id !== req.user.gym_id)
    return res.status(403).json({ error: "Cross-tenant access denied" });
  const gym = db.prepare("SELECT * FROM gyms WHERE id = ?").get(id);
  if (!gym) return res.status(404).json({ error: "Gym not found" });
  res.json(gym);
});
r.put("/:id", requireRole("super_admin", "gym_admin"), (req, res) => {
  const id = Number(req.params.id);
  if (req.user.role !== "super_admin" && id !== req.user.gym_id)
    return res.status(403).json({ error: "Cross-tenant access denied" });
  const cur = db.prepare("SELECT * FROM gyms WHERE id = ?").get(id);
  if (!cur) return res.status(404).json({ error: "Gym not found" });
  const f = ["name","owner_name","email","phone","address","city","status","plan_tier"];
  const next = { ...cur }; f.forEach(k => { if (req.body[k] !== undefined) next[k] = req.body[k]; });
  db.prepare("UPDATE gyms SET name=?,owner_name=?,email=?,phone=?,address=?,city=?,status=?,plan_tier=? WHERE id=?")
    .run(next.name, next.owner_name, next.email, next.phone, next.address, next.city, next.status, next.plan_tier, id);
  res.json(db.prepare("SELECT * FROM gyms WHERE id = ?").get(id));
});
module.exports = r;
