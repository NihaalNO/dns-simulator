# DomainFlow

> **"Understand the Internet, One DNS Query at a Time."**

DomainFlow is a full-stack Computer Networks educational platform and interactive DNS protocol simulator. It combines **real DNS resolution** (via `dnspython`), **interactive network topology visualization** (via React Flow), **backend TTL caching**, **failure simulation**, and **real-time analytics** backed by FastAPI and Supabase PostgreSQL (with automatic Local Demonstration Mode fallback).

---

## 1. Project Overview

Every time you open `google.com`, `youtube.com`, `github.com`, or `instagram.com`, your browser relies on the Domain Name System (DNS) to translate human-readable hostnames into routable IP addresses. DomainFlow makes this invisible protocol tangible by separating **live DNS operations** from **educational protocol simulations**, ensuring networking accuracy and zero fabricated metrics.

---

## 2. Features

- **Dashboard**: Live KPIs (Total Queries, Cache Hit Rate, Avg Latency, Success Rate), query activity chart, recent DNS operations, and quick-lookup presets.
- **DNS Lookup Engine**: Real DNS resolution for `A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT`, `SOA`, and `PTR` records against public resolvers (`8.8.8.8`, `1.1.1.1`, `9.9.9.9`, `208.67.222.222`), with full error handling (`NXDOMAIN`, `TIMEOUT`, `SERVFAIL`, `NO_RECORDS`, `INVALID_DOMAIN`).
- **DNS Resolution Visualizer**: Interactive React Flow topology across 6 nodes (*Client/Browser*, *Recursive Resolver*, *Root DNS*, *TLD DNS*, *Authoritative DNS*, *Final IP*) with Play, Pause, Resume, Reset, Next/Previous step controls, and **Recursive vs. Iterative** mode switching.
- **DNS Cache Simulator**: Thread-safe backend TTL cache with live remaining TTL countdown, HIT/MISS tracking, custom TTL overrides, manual expiration simulation, cache clearing, and live **Uncached vs. Cached** latency comparison.
- **DNS Record Explorer**: Inspect all forward record types at once or individually with structured parsed metadata (MX priority/exchange, SOA serial/timers, TXT strings).
- **DNS Failure Simulator**: Isolated simulations for *DNS Timeout*, *Unavailable Resolver*, *NXDOMAIN*, *SERVFAIL*, *Expired Cache*, and *Misconfigured Domain*, explaining root causes, browser symptoms, and remediation steps.
- **Analytics Dashboard**: Recharts visualizations (Top Queried Domains, Record Type Distribution, Activity Over Time) powered strictly by recorded queries—with an honest empty state when no queries exist.
- **Settings**: Configure default public DNS resolver, record type, cache TTL override, simulation speed, and inspect backend/database connectivity.

---

## 3. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Framer Motion, React Flow (`@xyflow/react`), Recharts, `@supabase/supabase-js` |
| **Backend** | Python, FastAPI, Uvicorn, `dnspython`, Pydantic v2, SQLAlchemy 2.0, `psycopg` |
| **Database** | Supabase PostgreSQL (with automatic Local Demonstration Mode in-memory fallback) |
| **Testing** | `pytest`, FastAPI `TestClient`, TypeScript (`tsc -b`), Vite build |

---

## 4. Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────┐
│                     Frontend (React + Vite)                        │
│  Dashboard │ Lookup │ Visualizer │ Cache │ Records │ Failures │ UI │
└───────────────────────────────┬────────────────────────────────────┘
                                │ HTTP / JSON (CORS)
                                ▼
┌────────────────────────────────────────────────────────────────────┐
│                    FastAPI Backend (Python)                        │
│  ┌──────────────┐  ┌────────────────┐  ┌────────────────────────┐  │
│  │ DNS Service  │  │ Cache Service  │  │   Simulator Service    │  │
│  │ (dnspython)  │  │ (TTL + Stats)  │  │ (Recursive/Iterative)  │  │
│  └──────┬───────┘  └───────┬────────┘  └───────────┬────────────┘  │
│         └──────────────────┴───────────────────────┘               │
│                            │                                       │
│                   Storage Service (SQLAlchemy)                     │
└────────────────────────────┬───────────────────────────────────────┘
                             │
          ┌──────────────────┴──────────────────┐
          ▼                                     ▼
┌───────────────────┐                 ┌────────────────────┐
│ Supabase Postgres │                 │ Local Demo Mode    │
│ (DATABASE_URL set)│                 │ (In-Memory Store)  │
└───────────────────┘                 └────────────────────┘
```

---

## 5. DNS Resolution Explanation

1. **Client / Browser** checks local OS/browser caches, then sends a DNS query to its configured **Recursive DNS Resolver** (`RD=1`).
2. **Recursive DNS Resolver** checks its own cache. On a cache miss, it queries a **Root DNS Server** (`.`).
3. **Root DNS Server** responds with a referral to the appropriate **TLD DNS Server** (e.g., `.com`).
4. **TLD DNS Server** responds with a referral to the domain's **Authoritative DNS Server**.
5. **Authoritative DNS Server** returns the official record (`AA=1`) and TTL. The Recursive Resolver caches it and returns the final answer to the **Client / Browser**.

---

## 6. Recursive vs. Iterative Resolution

- **Recursive Resolution (`RD=1`)**: The Client/Browser delegates the entire resolution job to the Recursive Resolver. The browser **never** queries Root, TLD, or Authoritative servers directly; the Recursive Resolver follows all referrals on the client's behalf and returns the final IP.
- **Iterative Resolution (`RD=0`)**: Demonstrates how a querier (such as the Recursive Resolver itself) communicates with upstream servers using `RD=0`. Each upstream server returns the best referral it knows (Root → TLD → Authoritative) rather than resolving the full chain itself.

---

## 7. Database Setup

The complete PostgreSQL schema is located in [database/schema.sql](database/schema.sql).

1. Create a Supabase project (or local PostgreSQL instance).
2. Open the **Supabase SQL Editor** and execute `database/schema.sql`.
3. This creates:
   - `dns_queries`
   - `dns_cache`
   - `simulation_sessions`
   - `application_settings`
   along with indexes, `CHECK` constraints, and Row Level Security (RLS) policies.
4. Copy your PostgreSQL connection string into `backend/.env` as `DATABASE_URL`.

> **Local Demonstration Mode**: If `DATABASE_URL` is left empty, DomainFlow runs fully in-memory and clearly indicates `Local Demo Mode (In-Memory Persistence)` in the UI.

---

## 8. Environment Variable Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
```env
APP_ENV=development
HOST=0.0.0.0
PORT=8000
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
DATABASE_URL=
DEFAULT_DNS_RESOLVER=8.8.8.8
DNS_TIMEOUT_SECONDS=5.0
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```
*(Never place Supabase `service_role` keys or database passwords in `frontend/.env`.)*

---

## 9. Installation Instructions

### Backend
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
```

### Frontend
```bash
cd frontend
npm install
```

---

## 10. Frontend Startup Commands

```bash
cd frontend
npm run dev
```
The frontend dev server runs at `http://localhost:5173`.

---

## 11. Backend Startup Commands

```bash
cd backend
# Using the virtual environment:
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
```
Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

---

## 12. API Documentation

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health, DB connection status, persistence mode |
| `GET` | `/api/dns/lookup?domain=example.com&type=A` | Real DNS lookup with cache integration |
| `POST` | `/api/dns/simulate` | Educational recursive/iterative resolution steps |
| `GET` | `/api/dns/cache` | List cached DNS entries with remaining TTL |
| `DELETE` | `/api/dns/cache` | Clear all cached DNS entries |
| `GET` | `/api/dns/cache/stats` | Cache hit/miss counters and hit rate |
| `POST` | `/api/dns/cache/configure` | Enable/disable cache or set TTL override |
| `POST` | `/api/dns/cache/expire` | Simulate cache expiration |
| `POST` | `/api/dns/cache/compare?domain=example.com&type=A` | Compare uncached vs. cached lookup latency |
| `POST` | `/api/dns/failure-simulation` | Isolated DNS failure scenario simulation |
| `GET` | `/api/analytics/overview` | Aggregated query & cache metrics |
| `GET` | `/api/analytics/queries` | Recent DNS query history |
| `GET` | `/api/analytics/distribution` | Top domains, record types, and time-series activity |
| `GET` / `PUT` | `/api/settings` | Read or update application settings |

---

## 13. Testing Instructions

Run the automated backend test suite:
```bash
cd backend
.\.venv\Scripts\pytest.exe -v
```

Verify frontend TypeScript compilation and production bundle:
```bash
cd frontend
npm run build
```

---

## 14. Screenshots

Once both servers are running (`http://localhost:5173`), explore:
- **Dashboard**: `/`
- **DNS Lookup Engine**: `/lookup`
- **Resolution Visualizer**: `/visualizer`
- **Cache Simulator**: `/cache`
- **Record Explorer**: `/records`
- **Failure Simulator**: `/failures`
- **Analytics**: `/analytics`
- **Settings**: `/settings`

---

## 15. Known Limitations

- **Private Network Protection**: By design, private/loopback/link-local IP addresses (e.g., `127.0.0.1`, `10.0.0.0/8`) and `.local`/`.internal` domains are rejected to prevent SSRF or internal network probing.
- **Educational Simulation**: The Resolution Visualizer and Failure Simulator model standard DNS protocol hops educationally and are explicitly tagged as `simulated`, separate from live `dnspython` packet exchanges.
- **In-Memory Fallback**: When `DATABASE_URL` is not configured, query history and cache entries reset when the backend process restarts.

---

## CI/CD PIPELINE AND DEPLOYMENT

DomainFlow uses **GitHub Actions** for Continuous Integration (CI) and **Vercel CLI** (gated on CI completion) for Continuous Deployment (CD) of the React/Vite frontend.

### Pipeline Architecture

```
Developer pushes code / opens PR
        │
        ▼
GitHub Actions: CI (.github/workflows/ci.yml)
  ├── Frontend CI (npm ci, tsc -b --noEmit, ESLint if present, vite build)
  ├── Backend CI (Python 3.13, pip install, compileall, FastAPI import, pytest -v)
  └── Security & Database Validation (no .env, secret scan, SQL migration check)
        │
        ▼
All CI Checks Passed?
   ├── NO  ──► Workflow fails; deployment is blocked
   └── YES ──► workflow_run triggers deployment
                  ├── PR to main ──► Preview Deployment (.github/workflows/preview-deploy.yml)
                  └── Push to main ─► Production Deployment (.github/workflows/production-deploy.yml)
```

### GitHub Actions Workflows

1. **[.github/workflows/ci.yml](.github/workflows/ci.yml)** (`name: CI`)
   - Triggers on `pull_request` and `push` to `main`.
   - Runs three parallel jobs: `Frontend CI`, `Backend CI`, and `Security & Database Validation`.
   - Uses `contents: read` least-privilege permissions and cancels superseded runs on the same ref.
2. **[.github/workflows/preview-deploy.yml](.github/workflows/preview-deploy.yml)** (`name: Preview Deployment (Vercel)`)
   - Triggers via `workflow_run` only when `CI` completes with `conclusion == 'success'` on a `pull_request`.
   - Builds and deploys a Vercel Preview URL for the PR commit and records the URL in the GitHub Actions job summary.
3. **[.github/workflows/production-deploy.yml](.github/workflows/production-deploy.yml)** (`name: Production Deployment (Vercel)`)
   - Triggers via `workflow_run` only when `CI` completes with `conclusion == 'success'` on a `push` to `main`.
   - Uses `concurrency: production-deploy` (`cancel-in-progress: false`) and the GitHub `production` environment.
   - Verifies `VITE_API_BASE_URL` is set so production builds never point to `localhost`.

### Required GitHub Secrets & Variables

Configure these in **GitHub Repository → Settings → Secrets and variables → Actions**:

**Secrets** (encrypted):
- `VERCEL_TOKEN` — Vercel personal/team access token
- `VERCEL_ORG_ID` — Vercel Team/Org ID (e.g. `team_...`)
- `VERCEL_PROJECT_ID` — Vercel Project ID for DomainFlow frontend (`prj_...`)

**Variables** (non-secret build configuration):
- `VITE_API_BASE_URL` — Public HTTPS URL of the deployed FastAPI backend (required for production builds)
- `VITE_SUPABASE_URL` — Supabase project URL (optional, public)
- `VITE_SUPABASE_ANON_KEY` — Supabase public `anon` key only (optional; **never** use `service_role`)

### Vercel Project Connection

- **Current Status**: No Vercel project is linked to `NihaalNO/dns-simulator` yet, so CI/CD uses **GitHub Actions + Vercel CLI** (`frontend/vercel.json` handles Vite build settings and React Router SPA rewrites).
- **Avoiding Duplicate Deployments**: If you create the Vercel project via CLI (`cd frontend && npx vercel link`) or dashboard, **disable Vercel's automatic Git push builds** (or leave Git integration disconnected) so deployments are triggered exclusively by GitHub Actions after CI passes.

### Branch Protection Setup

In **GitHub Repository → Settings → Branches → Add branch protection rule** (or Rulesets) for `main`:
1. Enable **Require a pull request before merging**.
2. Enable **Require status checks to pass before merging**.
3. Require these exact status checks:
   - `Frontend CI`
   - `Backend CI`
   - `Security & Database Validation`

### Backend Deployment Requirements

Deploying `frontend/` to Vercel **does not** deploy the Python FastAPI backend (`backend/`). Host `backend/` on a Python-capable platform (e.g., Railway, Render, Fly.io, or Cloud Run) with:
- **Start command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
- **Required environment variables**:
  - `CORS_ORIGINS` — Include your Vercel production URL (e.g., `https://domainflow.vercel.app`)
  - `DATABASE_URL` — Supabase PostgreSQL connection string (`postgresql+psycopg://...`)
  - `DEFAULT_DNS_RESOLVER` — `8.8.8.8` (or `1.1.1.1`)
- Set `VITE_API_BASE_URL` in GitHub Actions Variables to the deployed backend's HTTPS URL.

### Supabase Environment Configuration

- SQL migrations live in [database/schema.sql](database/schema.sql) and [database/002_auth_users.sql](database/002_auth_users.sql).
- **DNS-Simulator** (`dyszphfzlxnluhezolba`) currently has all 6 tables (`dns_queries`, `dns_cache`, `simulation_sessions`, `application_settings`, `users`, `user_sessions`) with RLS enabled.
- CI validates migration files without connecting to or mutating production databases. Apply new migrations manually via the Supabase SQL Editor or `supabase db push` against staging first.

### Troubleshooting Common Deployment Failures

- **Missing `VERCEL_*` secrets**: Both `preview-deploy.yml` and `production-deploy.yml` fail fast with an explicit error listing missing secrets.
- **`VITE_API_BASE_URL` missing in production**: `production-deploy.yml` blocks deployment if `VITE_API_BASE_URL` is unset so the live site never calls `http://localhost:8000`.
- **404 on page refresh (e.g., `/visualizer`)**: Ensure `frontend/vercel.json` is present and Vercel's Root Directory is set to `frontend`.
- **CORS errors in production**: Verify the backend `CORS_ORIGINS` environment variable includes the exact `https://` Vercel domain.
