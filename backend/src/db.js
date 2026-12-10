// SQLite database layer (better-sqlite3). For production scale use
// database/schema.postgres.sql with the same tables on PostgreSQL.
const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "data", "gym.db");
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS gyms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
  owner_name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT,
  status TEXT NOT NULL DEFAULT 'active', plan_tier TEXT NOT NULL DEFAULT 'starter',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER REFERENCES gyms(id),
  name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('super_admin','gym_admin','staff')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS membership_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms(id),
  name TEXT NOT NULL, duration_days INTEGER NOT NULL DEFAULT 30, price REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms(id),
  plan_id INTEGER REFERENCES membership_plans(id),
  full_name TEXT NOT NULL, email TEXT, phone TEXT, gender TEXT, date_of_birth TEXT,
  address TEXT, emergency_contact_name TEXT, emergency_contact_phone TEXT,
  join_date TEXT NOT NULL, cycle_start_date TEXT NOT NULL,
  fee_amount REAL NOT NULL DEFAULT 0, fee_paid_date TEXT, next_due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired','frozen','cancelled')),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER NOT NULL REFERENCES gyms(id),
  member_id INTEGER NOT NULL REFERENCES members(id),
  invoice_no TEXT NOT NULL, amount REAL NOT NULL,
  payment_date TEXT NOT NULL, method TEXT NOT NULL DEFAULT 'cash'
    CHECK(method IN ('cash','card','bank','online')),
  period_from TEXT, period_to TEXT,
  balance_after REAL NOT NULL DEFAULT 0,
  settlement_status TEXT NOT NULL DEFAULT 'partial' CHECK(settlement_status IN ('partial','settled')),
  notes TEXT, recorded_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Audit history: one row per changed field (old -> new), plus create/payment events.
-- This powers the "History" block on the member detail page: what changed, by whom, when.
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gym_id INTEGER, member_id INTEGER REFERENCES members(id),
  entity_type TEXT NOT NULL DEFAULT 'member', entity_id INTEGER,
  action TEXT NOT NULL, field_name TEXT, old_value TEXT, new_value TEXT,
  changed_by_user_id INTEGER, changed_by_name TEXT, changed_by_role TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_members_gym ON members(gym_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_gym_date ON payments(gym_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_member ON payments(member_id);
CREATE INDEX IF NOT EXISTS idx_audit_member ON audit_logs(member_id, created_at);
`);
module.exports = db;
