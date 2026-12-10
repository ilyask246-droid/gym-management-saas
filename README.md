# IronDesk — Gym Management SaaS

A complete **multi-tenant Gym Management SaaS**: every gym is a separate client (tenant) with its own dashboard, members, finance, payments, analytics, audit history, and date-range exports. Built to sell to real gyms: onboard a gym in minutes, import its members, take payments with settlement tracking, and export reports for any date range.

## Screenshots

> _Placeholder — add screenshots of the Dashboard, Members table, Member detail + History, and Finance pages here (drop PNGs in `docs/screenshots/` and link them)._

## Features

- **Multi-tenant isolation** — every query is scoped by `gym_id`; gym admins/staff are pinned to their own gym (cross-tenant requests return `403`). The SaaS owner (super admin) switches between gyms.
- **Per-gym dashboard** — KPI cards (total/active/expired members, revenue this month, new joins, expiring in 7 days, overdue, outstanding balance), revenue & joins charts, plan distribution.
- **Members table (rows/columns)** — total count, search, status filter, **server-side pagination: 10 per page by default, selectable 10/25/50/100 (hard max 100)** to keep API latency low.
- **Member onboarding** — name, contact, plan, join date, fee amount, fee paid date, next due date (auto-calculated from plan duration), emergency contact, optional initial payment. Bulk CSV import supported (`members-import-template.csv`).
- **Payment settlement logic** — record cash/card/bank/online payments with invoice numbers; partial payments leave a balance; when cycle payments reach the fee the member becomes **settled** (balance = 0); overdue is auto-detected after the due date.
- **Member detail page** — complete editable profile, settlement summary, payment history, renew/freeze, and a **History block**: every edit shows *what field changed, old → new value, edited by whom, at what date/time* (stored in `audit_logs`).
- **Finance** — revenue today/month/total, revenue by method and by month, recent payments, membership plan management.
- **Exports** — pick a **From/To date range** + **CSV or Excel (XLSX)**; only records inside the range are downloaded (members by join date, payments by payment date).
- **Roles & security** — JWT auth, bcrypt passwords, `super_admin` / `gym_admin` / `staff`, Helmet headers, rate limiting, CORS locked to your domain, `/health` + `/ready` endpoints, graceful shutdown.
- **Production-ready** — Docker Compose (dev + prod with Caddy auto-HTTPS + Postgres), GitHub Actions CI + SSH deploy, daily DB backup script, Render blueprint.

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Node.js, Express, JWT, bcryptjs, ExcelJS |
| Database | SQLite (better-sqlite3) for zero-setup local run; PostgreSQL schema (`database/schema.postgres.sql`, with Row-Level Security notes) for production scale |
| Frontend | React + Vite, React Router, Recharts |
| Deploy | Docker, Caddy (auto-HTTPS), GitHub Actions, Render/Railway/Hetzner |

## Local setup

```bash
# 1) Backend — http://localhost:4000
cd backend
npm install
cp .env.example .env
npm run seed        # 3 demo gyms × 28 members
npm start

# 2) Frontend — http://localhost:5173  (new terminal)
cd frontend
npm install
npm run dev
```

Run the smoke tests (login, pagination, audit history, settlement, exports, tenant isolation):

```bash
cd backend && npm test
```

## Demo logins

| Role | Email | Password |
|---|---|---|
| SaaS Owner (super_admin) | `owner@gymsaas.com` | `owner123` |
| Gym Admin — PowerHouse | `admin@powerhouse.com` | `admin123` |
| Gym Admin — Iron Paradise | `admin@ironparadise.com` | `admin123` |
| Gym Admin — FitLife | `admin@fitlife.com` | `admin123` |
| Staff | `staff1@gymsaas.com` | `staff123` |

> ⚠️ **Demo credentials are for local testing only. Change/remove them before production** — create your real super admin with `npm run create-super-admin` (see Deployment below) and never seed demo data on a live server.

## API endpoints

All endpoints are under `/api` and require `Authorization: Bearer <JWT>` (except login/register). Super admins select a gym with the `X-Gym-Id` header or `?gym_id=`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Login → JWT |
| GET | `/auth/me` | Current user |
| POST | `/auth/register-gym` | Create gym tenant + gym_admin + default plans |
| GET/POST | `/gyms` | List gyms (paginated, with member/revenue totals) / create (super admin) |
| GET/PUT | `/gyms/:id` | Gym details / update |
| GET/POST/PUT/DELETE | `/plans` | Membership plans for the gym |
| GET | `/members?page&limit&search&status&plan_id&from&to` | Members table (server-side pagination) |
| POST | `/members` | Onboard member (optional `initial_payment`) |
| POST | `/members/import` | Bulk import `{ rows: [...] }` (see template CSV) |
| GET | `/members/:id` | Member detail + settlement + payments |
| PUT | `/members/:id` | Edit member (writes field-level audit history) |
| DELETE | `/members/:id` | Cancel membership (soft delete) |
| POST | `/members/:id/renew` | Start a new billing cycle |
| GET | `/members/:id/history` | Audit history: field, old → new, by whom, when |
| GET | `/members/:id/payments` | Member's payments |
| GET | `/payments?page&limit&from&to&method&member_id` | Payments (paginated, with total amount) |
| POST | `/payments` | Record payment with settlement calculation |
| GET/DELETE | `/payments/:id` | Payment detail / delete |
| GET | `/analytics/overview` | KPI totals for the dashboard |
| GET | `/analytics/revenue-by-month` · `/joins-by-month` · `/plan-distribution` | Chart data |
| GET | `/analytics/expiring?days=7` · `/analytics/overdue` | Expiring & overdue member lists |
| GET | `/analytics/finance` | Revenue today/month/total, by method, recent payments |
| GET | `/exports/members?from&to&format=csv\|xlsx` | Members export — **only join dates in range** |
| GET | `/exports/payments?from&to&format=csv\|xlsx` | Payments export — **only payment dates in range** |
| GET | `/health` · `/ready` | Health checks (root path, no auth) |

### Pagination

`?page=1&limit=10` — limit defaults to 10 and is **clamped to 1–100**. Responses include `meta: { total, page, limit, totalPages }` so the UI can show "Showing 1–10 of 84 · Page 1/9" with a 10/25/50/100 selector.

### Settlement logic

A member owes `fee_amount` per billing cycle `[cycle_start_date, next_due_date]`. `balance_due = fee − payments in cycle`. Balance `0` → **settled**; partial payment → **partial** with remaining balance; balance > 0 after the due date → **overdue**. Each payment stores `balance_after` and `settlement_status`, plus an invoice number.

### Audit history

Every create, field edit, status change, renewal and payment writes to `audit_logs` with `field_name`, `old_value`, `new_value`, `changed_by_name`, `changed_by_role`, and timestamp — shown as the History timeline on the member page.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `PORT` | backend | API port (default 4000) |
| `JWT_SECRET` | backend | JWT signing secret — **use a long random value in production** |
| `JWT_EXPIRES` | backend | Token lifetime (default `7d`) |
| `DB_PATH` | backend | SQLite file path (local/dev) |
| `CORS_ORIGIN` | backend | Allowed frontend origin(s), comma-separated |
| `DOMAIN` | prod compose | Your domain for Caddy HTTPS |
| `POSTGRES_PASSWORD` | prod compose | Postgres password |
| `SUPER_ADMIN_EMAIL/PASSWORD/NAME` | create-super-admin | First production owner account |

## Docker deployment

```bash
# Development stack
docker compose up --build

# Production stack (Caddy auto-HTTPS + Postgres + API + frontend)
cp .env.production.example .env.production   # edit EVERY value
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

## Deploy from GitHub

**Push this project to GitHub:**

```bash
git init
git add .
git commit -m "Initial commit: Gym Management SaaS"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/gym-management-saas.git
git push -u origin main
```

**Then deploy:**

- **Hetzner VPS (recommended for real gyms, ~€3.79/mo)** — clone the repo on the server, set `.env.production`, run the prod compose file; Caddy handles HTTPS. GitHub Actions (`.github/workflows/deploy.yml`) can auto-deploy on every push to `main` via SSH.
- **Render** — New → Blueprint → select the repo (`render.yaml` included); set `CORS_ORIGIN` after the frontend URL is known.
- **Railway** — New Project → Deploy from GitHub repo; add the env vars above. Note: reviews reported an Oct 2026 Railway env-var security incident — rotate secrets and prefer a VPS for real client data.

> Pricing figures are approximate 2026 context — always verify current pricing at the provider.

## Project structure

```
gym-management-saas/
├── backend/
│   ├── src/
│   │   ├── server.js            # Express app, security, health, graceful shutdown
│   │   ├── db.js                # SQLite schema (gyms, users, members, payments, audit_logs…)
│   │   ├── seed.js              # Demo data: 3 gyms × 28 members
│   │   ├── create-super-admin.js
│   │   ├── middleware/auth.js   # JWT, roles, tenant isolation
│   │   ├── routes/              # auth, gyms, plans, members, payments, analytics, exports
│   │   └── utils/               # pagination, settlement, audit diff
│   └── test/smoke.test.js
├── frontend/
│   └── src/                     # pages: Dashboard, Members, MemberDetail, Payments, Finance, Exports, Gyms
├── database/schema.postgres.sql
├── scripts/                     # backup-db.sh (daily, 14-day rotation), deploy.sh
├── .github/workflows/           # ci.yml (tests + build), deploy.yml (SSH deploy)
├── docker-compose.yml           # dev stack
├── docker-compose.prod.yml      # prod: Caddy + Postgres + API + frontend
├── Caddyfile
├── render.yaml
├── members-import-template.csv
└── README.md
```

## License

MIT — see `LICENSE`. You own your deployment and your gyms' data; gyms own their member data (export it for them on offboarding via the Exports page).
