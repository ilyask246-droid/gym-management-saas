// Production: create the SaaS owner WITHOUT demo passwords.
// Usage: SUPER_ADMIN_EMAIL=you@domain.com SUPER_ADMIN_PASSWORD='strong-pass' SUPER_ADMIN_NAME='Your Name' npm run create-super-admin
const bcrypt = require("bcryptjs");
const db = require("./db");
const email = (process.env.SUPER_ADMIN_EMAIL || "").toLowerCase().trim();
const password = process.env.SUPER_ADMIN_PASSWORD || "";
const name = process.env.SUPER_ADMIN_NAME || "SaaS Owner";
if (!email || password.length < 10) { console.error("Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD (>=10 chars)."); process.exit(1); }
const existing = db.prepare("SELECT id FROM users WHERE email=?").get(email);
if (existing) { db.prepare("UPDATE users SET password_hash=?, role='super_admin', is_active=1 WHERE id=?").run(bcrypt.hashSync(password, 12), existing.id); console.log("Super admin updated:", email); }
else { db.prepare("INSERT INTO users (gym_id,name,email,password_hash,role) VALUES (NULL,?,?,?,'super_admin')").run(name, email, bcrypt.hashSync(password, 12)); console.log("Super admin created:", email); }
