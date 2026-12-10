const jwt = require("jsonwebtoken");
const db = require("../db");
function auth(req, res, next) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET || "dev-secret");
    const user = db.prepare("SELECT id, gym_id, name, email, role, is_active FROM users WHERE id = ?").get(payload.sub);
    if (!user || !user.is_active) return res.status(401).json({ error: "Invalid user" });
    req.user = user; next();
  } catch { return res.status(401).json({ error: "Invalid or expired token" }); }
}
function requireRole(...roles) {
  return (req, res, next) =>
    roles.includes(req.user.role) ? next() : res.status(403).json({ error: "Insufficient role" });
}
// Tenant isolation: gym_admin/staff are pinned to their own gym_id.
// super_admin selects a gym via ?gym_id=, X-Gym-Id header, or body.gym_id.
// A non-super user asking for another gym gets 403 — never cross-tenant data.
function resolveGym(req, res, next) {
  const requested = req.query.gym_id || req.headers["x-gym-id"] || (req.body && req.body.gym_id);
  if (req.user.role === "super_admin") {
    req.gymId = requested ? Number(requested) : null; // null = all gyms (list views)
  } else {
    if (requested && Number(requested) !== req.user.gym_id)
      return res.status(403).json({ error: "Cross-tenant access denied" });
    req.gymId = req.user.gym_id;
  }
  next();
}
function requireGym(req, res, next) {
  if (!req.gymId) return res.status(400).json({ error: "gym_id is required (select a gym)" });
  next();
}
module.exports = { auth, requireRole, resolveGym, requireGym };
