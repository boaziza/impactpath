# ImpactPath Africa

A career and internship **matching platform for African Leadership University (ALU) students**.
Unlike keyword job boards, ImpactPath matches students to opportunities on **mission alignment** —
their impact goals, target sectors, and skills — scored by a weighted matching engine.

Three roles: **Student**, **Employer**, and **Administrator** (ALU career services).

> **Live demo:** https://impact-path.onrender.com

---

## Tech stack

| Layer     | Technology |
| --------- | ---------- |
| Frontend  | React 19 + TypeScript, Vite, React Router |
| Backend   | Node.js + Express (REST API) |
| Database  | PostgreSQL (hosted on [Supabase](https://supabase.com)) |
| Auth      | JWT (24-hour expiry) + bcrypt password hashing |
| Hosting   | Render (single web service) |

**Architecture.** This is a three-tier app deployed as **one service**: the Express server exposes the
REST API under `/api` **and** serves the built React single-page app. That means one public URL, no CORS
configuration, and no separate frontend host. The React client talks to the API on the same origin. The
database is a separate managed Postgres instance (Supabase), connected over `DATABASE_URL`.

---

## Prerequisites

- **Node.js 20+** and npm (comes with Node)
- A free **[Supabase](https://supabase.com)** account (for the Postgres database) — or any Postgres 14+
  connection string if you'd rather host it elsewhere
- Git

---

## Setup from zero

### 1. Clone the repo

```bash
git clone https://github.com/boaziza/impactpath.git
cd impactpath
```

### 2. Create the database

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in the Supabase dashboard, paste the entire contents of
   [`impactpath_supabase_setup.sql`](./impactpath_supabase_setup.sql) from this repo, and run it.
   It's safe to re-run — it drops and recreates everything, including demo seed data.
3. Get your connection string: **Project Settings → Database → Connection string** (use the
   **Connection pooling** tab, port `6543` or `5432` both work). Copy the URI and fill in your
   database password.

### 3. Configure environment variables

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and set `DATABASE_URL` to the connection string from step 2:

| Variable            | Required | Default        | Purpose |
| ------------------- | -------- | -------------- | ------- |
| `DATABASE_URL`      | **yes**  | —              | Postgres/Supabase connection string |
| `JWT_SECRET`        | recommended | dev fallback | Signing secret for JWTs — **set this in production** |
| `AUTO_VERIFY`       | no       | `true`         | Auto-verify new accounts (no SMTP in this prototype) |
| `DEV_RETURN_TOKENS` | no       | `true`         | Return verify/reset links in API responses (no SMTP) |

### 4. Install dependencies

```bash
npm --prefix server install
npm --prefix frontend install
```

### 5. Run it

**Option A — two terminals (hot reload while developing):**

```bash
# terminal 1 — API on :4000
npm --prefix server run dev

# terminal 2 — Vite dev server on :5173 (proxies /api to :4000)
npm --prefix frontend run dev
```

Open **http://localhost:5173**.

**Option B — one service (production-like):**

```bash
# from the project root
npm run build     # installs frontend deps, builds the React app, installs server deps
npm start          # starts Express, serving the API + the built app
```

Open **http://localhost:4000**.

---

## Demo logins

Seeded by `impactpath_supabase_setup.sql`:

| Role                  | Email                         | Password       | Notes |
| --------------------- | ----------------------------- | -------------- | ----- |
| Student               | `student@student.com`         | `Student1234`  | Full profile with mission statement, sectors, and skills |
| Employer (approved)   | `talent@greenfarm.co`         | `Employer1234` | Active postings |
| Employer (pending)    | `hr@medlink.io`               | `Employer1234` | Awaiting admin approval |
| Admin                 | `admin@staff.com`             | `Admin1234`    | ALU career services |

New **student** registrations require a `@student.com` email; new **staff** registrations use
`/register/staff` with a `@staff.com` email and start **pending approval** — an existing admin must
approve them (Admin dashboard → "Staff awaiting approval") before they get admin access. The seeded
demo student above predates that change, which is why its email is still `@alueducation.com`.

---

## Deploy to Render (one service, free tier)

1. Push this repo to GitHub and make it **public** (see below).
2. In the [Render dashboard](https://dashboard.render.com), click **New → Web Service** and connect the repo.
   (A `render.yaml` blueprint is included, so Render can also auto-detect the settings.)
3. Settings:
   - **Runtime:** Node
   - **Build Command:** `npm run build`
   - **Start Command:** `npm start`
   - **Environment variables:**
     - `DATABASE_URL` = your Supabase connection string (from setup step 2)
     - `JWT_SECRET` = any long random string
4. Create the service. The first build takes a few minutes; when it's live you'll get a public URL.
   Put that URL at the top of this README and in your submission.

---

## Push to GitHub

```bash
git add .
git commit -m "Add Express + Postgres backend and full student/employer/admin app"
git push origin main
```

---

## What the app does (mapped to the SRS)

Full requirements and system design (use case, class, sequence, and component diagrams) are in the
[SRS document](https://docs.google.com/document/d/1_45tz9ETcFwHoF0oF9_BR09FZqvy59tDl5c78ye_Peo/edit?tab=t.0#heading=h.385ldchy1llk).

- **Authentication (FR1)** — student registration (`@student.com` email required), employer
  registration, staff registration (`@staff.com`, requires admin approval), email verification
  endpoint, login with 24h JWT, password reset (1-hour link). bcrypt hashing, RBAC.
- **Student profile (FR2)** — mission statement (50–300 words), 1–3 impact sectors, skills with
  proficiency, portfolio/GitHub/LinkedIn links, live profile-completeness indicator.
- **Opportunity management (FR3)** — employers create/edit/deactivate opportunities; first-time
  (unapproved) employers' postings are held as **Under Review** until an admin approves them.
- **Matching engine (FR4)** — weighted mission-alignment score (mission keywords 40%, sectors 25%,
  skills 25%, location 10%); ranked student feed with filters (sector / type / location / min score);
  ranked student list per opportunity for employers.
- **Applications (FR5)** — apply with a cover note, duplicate applications rejected, student status
  tracking, employer review with status updates.
- **Notifications (FR6)** — in-app notifications for new matches (score ≥ 70), application status
  changes, and new applications to employers.
- **Admin (FR7)** — employer verification, staff account approval, listing moderation, analytics
  dashboard, CSV report export.

### Prototype simplifications

- **No SMTP:** email verification and password reset are fully implemented, but since there is no mail
  server, accounts are auto-verified (`AUTO_VERIFY=true`) and verify/reset links are returned in the API
  response for the demo. Set `AUTO_VERIFY=false` to require verification.
- **In-app notifications only:** no email delivery for new-match/status-change/new-application alerts.

---

## Project structure

```
impactpath/
├── frontend/                        React + TypeScript + Vite SPA
│   └── src/
│       ├── api/                     typed API client + per-domain modules
│       ├── auth/                    auth context + route guards (RBAC)
│       ├── layout/                  app shell + role-based nav
│       └── pages/                   Home, auth, student, employer, admin, notifications
├── server/                          Node + Express REST API
│   ├── .env.example                 template for server/.env
│   └── src/
│       ├── db.js                    Postgres connection + query helpers
│       ├── env.js                   loads server/.env by absolute path
│       ├── auth.js                  JWT + RBAC middleware
│       ├── matching.js              weighted matching engine
│       └── routes/                  auth, students, opportunities, applications, matches, notifications, admin
├── impactpath_supabase_setup.sql    database schema + seed data (run once in Supabase SQL editor)
├── package.json                     build + start scripts (single service)
└── render.yaml                      Render deploy blueprint
```
