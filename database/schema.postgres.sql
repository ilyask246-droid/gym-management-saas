-- PostgreSQL production schema (same tables as the SQLite dev database).
-- Tenant isolation: every business table carries gym_id. Enable Row-Level
-- Security and set `app.current_gym_id` per request/connection so the
-- database itself blocks cross-tenant reads even if app code has a bug.
CREATE TABLE gyms (
  id BIGSERIAL PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
  owner_name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT,
  status TEXT NOT NULL DEFAULT 'active', plan_tier TEXT NOT NULL DEFAULT 'starter',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY, gym_id BIGINT REFERENCES gyms(id),
  name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin','gym_admin','staff')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE membership_plans (
  id BIGSERIAL PRIMARY KEY, gym_id BIGINT NOT NULL REFERENCES gyms(id),
  name TEXT NOT NULL, duration_days INT NOT NULL DEFAULT 30, price NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE members (
  id BIGSERIAL PRIMARY KEY, gym_id BIGINT NOT NULL REFERENCES gyms(id),
  plan_id BIGINT REFERENCES membership_plans(id),
  full_name TEXT NOT NULL, email TEXT, phone TEXT, gender TEXT, date_of_birth DATE,
  address TEXT, emergency_contact_name TEXT, emergency_contact_phone TEXT,
  join_date DATE NOT NULL, cycle_start_date DATE NOT NULL,
  fee_amount NUMERIC(12,2) NOT NULL DEFAULT 0, fee_paid_date DATE, next_due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','frozen','cancelled')),
  notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE payments (
  id BIGSERIAL PRIMARY KEY, gym_id BIGINT NOT NULL REFERENCES gyms(id),
  member_id BIGINT NOT NULL REFERENCES members(id), invoice_no TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL, payment_date DATE NOT NULL,
  method TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash','card','bank','online')),
  period_from DATE, period_to DATE, balance_after NUMERIC(12,2) NOT NULL DEFAULT 0,
  settlement_status TEXT NOT NULL DEFAULT 'partial' CHECK (settlement_status IN ('partial','settled')),
  notes TEXT, recorded_by BIGINT REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE audit_logs (
  id BIGSERIAL PRIMARY KEY, gym_id BIGINT, member_id BIGINT REFERENCES members(id),
  entity_type TEXT NOT NULL DEFAULT 'member', entity_id BIGINT, action TEXT NOT NULL,
  field_name TEXT, old_value TEXT, new_value TEXT,
  changed_by_user_id BIGINT, changed_by_name TEXT, changed_by_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_members_gym ON members(gym_id, status);
CREATE INDEX idx_payments_gym_date ON payments(gym_id, payment_date);
CREATE INDEX idx_payments_member ON payments(member_id);
CREATE INDEX idx_audit_member ON audit_logs(member_id, created_at);
-- Row-Level Security (apply per table):
-- ALTER TABLE members ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY tenant_isolation ON members
--   USING (gym_id = current_setting('app.current_gym_id')::bigint);
-- Repeat for payments, membership_plans, audit_logs. Super-admin queries
-- should run under a BYPASSRLS role or set app.current_gym_id per gym.
