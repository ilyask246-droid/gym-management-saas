const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../db");
const { auth } = require("../middleware/auth");
const r = express.Router();

r.post("/login", (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "email and password required" });
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(String(email).toLowerCase().trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: "Invalid credentials" });
  const token = jwt.sign({ sub: user.id, role: user.role },
    process.env.JWT_SECRET || "dev-secret", { expiresIn: process.env.JWT_EXPIRES || "7d" });
  res.json({ token, user: { id: user.id, gym_id: user.gym_id, name: user.name, email: user.email, role: user.role } });
});
r.get("/me", auth, (req, res) => res.json({ user: req.user }));
// SaaS onboarding: create a new gym tenant + its gym_admin + default plans.
r.post("/register-gym", (req, res) => {
  const { gym_name, owner_name, email, password, phone, city, address } = req.body || {};
  if (!gym_name || !email || !password) return res.status(400).json({ error: "gym_name, email, password required" });
  const slug = gym_name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36);
  try {
    const tx = db.transaction(() => {
      const g = db.prepare("INSERT INTO gyms (name, slug, owner_name, email, phone, city, address) VALUES (?,?,?,?,?,?,?)")
        .run(gym_name, slug, owner_name || null, email, phone || null, city || null, address || null);
      const u = db.prepare("INSERT INTO users (gym_id, name, email, password_hash, role) VALUES (?,?,?,?,'gym_admin')")
        .run(g.lastInsertRowid, owner_name || gym_name + " Admin", String(email).toLowerCase(), bcrypt.hashSync(password, 10));
      const insPlan = db.prepare("INSERT INTO membership_plans (gym_id, name, duration_days, price) VALUES (?,?,?,?)");
      insPlan.run(g.lastInsertRowid, "Monthly", 30, 3000);
      insPlan.run(g.lastInsertRowid, "Quarterly", 90, 8000);
      insPlan.run(g.lastInsertRowid, "Annual", 365, 25000);
      return { gym_id: g.lastInsertRowid, user_id: u.lastInsertRowid };
    });
    res.status(201).json({ ok: true, ...tx() });
  } catch (e) { res.status(400).json({ error: e.message }); }
});
module.exports = r;
