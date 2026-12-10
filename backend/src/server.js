require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const db = require("./db");
const app = express();
app.set("trust proxy", 1);
app.use(helmet());
// CORS locked to configured origin(s) in production (comma-separated CORS_ORIGIN).
const origins = (process.env.CORS_ORIGIN || "http://localhost:5173").split(",").map(s => s.trim());
app.use(cors({ origin: (origin, cb) => (!origin || origins.includes(origin) || origins.includes("*")) ? cb(null, true) : cb(new Error("CORS blocked")) }));
app.use(express.json({ limit: "1mb" }));
// Request logging without sensitive data (method, path, status, ms only — never bodies/tokens).
app.use((req, res, next) => { const t = Date.now(); res.on("finish", () => console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now()-t}ms`)); next(); });
// Rate limiting: general API limit + stricter login limit.
app.use("/api", rateLimit({ windowMs: 15*60*1000, max: 600, standardHeaders: true, legacyHeaders: false }));
app.use("/api/auth/login", rateLimit({ windowMs: 15*60*1000, max: 30 }));
// Health endpoints for Docker/Caddy/load balancers.
app.get("/health", (req, res) => res.json({ ok: true, service: "gym-saas-api", time: new Date().toISOString() }));
app.get("/ready", (req, res) => { try { db.prepare("SELECT 1").get(); res.json({ ok: true, db: "up" }); } catch { res.status(503).json({ ok: false, db: "down" }); } });
app.get("/api/health", (req, res) => res.json({ ok: true, service: "gym-saas-api", time: new Date().toISOString() }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/gyms", require("./routes/gyms"));
app.use("/api/plans", require("./routes/plans"));
app.use("/api/members", require("./routes/members"));
app.use("/api/payments", require("./routes/payments"));
app.use("/api/analytics", require("./routes/analytics"));
app.use("/api/exports", require("./routes/exports"));
app.use((req, res) => res.status(404).json({ error: "Not found" }));
const PORT = process.env.PORT || 4000;
const server = app.listen(PORT, () => console.log(`Gym SaaS API listening on http://localhost:${PORT}`));
// Graceful shutdown: stop accepting requests, close DB, then exit.
function shutdown(sig) { console.log(sig + " received, shutting down…"); server.close(() => { try { db.close(); } catch {} process.exit(0); }); setTimeout(() => process.exit(1), 10000); }
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
