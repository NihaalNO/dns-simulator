<div align="center">
  <img src="frontend/public/favicon.svg" alt="DomainFlow" width="64" height="64" />
  <h1>DomainFlow</h1>
  <p><strong>Understand the Internet, One DNS Query at a Time.</strong></p>
  <p>
    An interactive DNS protocol laboratory combining live <code>dnspython</code> resolution,
    recursive &amp; iterative packet topology visualization, backend TTL caching,
    isolated failure simulation, and per-user telemetry.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-18-161A26?style=flat-square&logo=react&logoColor=61DAFB" alt="React 18" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-161A26?style=flat-square&logo=typescript&logoColor=3178C6" alt="TypeScript" />
    <img src="https://img.shields.io/badge/FastAPI-0.115+-161A26?style=flat-square&logo=fastapi&logoColor=009688" alt="FastAPI" />
    <img src="https://img.shields.io/badge/dnspython-2.7+-2563EB?style=flat-square" alt="dnspython" />
    <img src="https://img.shields.io/badge/PostgreSQL-Supabase-161A26?style=flat-square&logo=supabase&logoColor=3ECF8E" alt="Supabase PostgreSQL" />
    <img src="https://img.shields.io/badge/CI%2FCD-GitHub%20Actions%20%2B%20Vercel-161A26?style=flat-square&logo=githubactions&logoColor=2088FF" alt="GitHub Actions" />
  </p>
</div>

---

## System Architecture

DomainFlow enforces a strict boundary between **live DNS packet exchanges** (`source_type: "real"`) and **educational protocol simulations** (`source_type: "simulated"`). All workspace routes and `/api/dns/*`, `/api/analytics/*`, and `/api/settings` endpoints require a verified bearer token and isolate records by `user_id`.

```mermaid
flowchart LR
    subgraph Client["React + Vite SPA (Wayfind UI)"]
        direction TB
        Home["Public Landing (/)"]
        Auth["Login & Signup (/login, /signup)"]
        Guard["ProtectedRoute + AuthContext"]
        Modules["Dashboard · Lookup · Visualizer · Cache · Records · Failures · Analytics · Settings"]
        Home --> Guard
        Auth --> Guard
        Guard --> Modules
    end

    subgraph API["FastAPI Backend (Python 3.13+)"]
        direction TB
        AuthMW["Bearer Token Auth (get_current_user)"]
        Val["Public IP & Domain Validator"]
        DNS["dnspython Resolver"]
        Cache["Thread-Safe TTL Cache"]
        Sim["Protocol & Failure Simulator"]
        Store["Storage Service (user_id scoped)"]
        AuthMW --> Val
        Val --> DNS
        DNS <--> Cache
        AuthMW --> Sim
        DNS --> Store
        Sim --> Store
    end

    subgraph Data["Persistence Layer"]
        direction TB
        PG["Supabase PostgreSQL (RLS + 6 tables)"]
        Mem["In-Memory Fallback (when DATABASE_URL unset)"]
    end

    Internet["Public Resolvers (8.8.8.8 / 1.1.1.1 / 9.9.9.9)"]

    Modules -- "HTTPS + Bearer Token" --> AuthMW
    DNS -- "UDP/TCP 53" --> Internet
    Store --> PG
    Store -. "Fallback" .-> Mem
```

---

## How DNS Resolution Works

In standard **recursive resolution** (`RD=1`), the browser sends a single query to its Recursive Resolver and **never** contacts Root, TLD, or Authoritative nameservers directly. The resolver follows referrals iteratively (`RD=0`) and caches the signed answer for its TTL.

```mermaid
sequenceDiagram
    autonumber
    participant B as Client / Browser
    participant R as Recursive Resolver (8.8.8.8)
    participant Root as Root DNS (.)
    participant TLD as TLD DNS (.com)
    participant Auth as Authoritative DNS

    B->>R: Standard Query: github.com IN A (RD=1)
    Note over R: Cache MISS — begin iterative delegation
    R->>Root: Iterative Query: github.com IN A (RD=0)
    Root-->>R: Referral: .com NS -> a.gtld-servers.net
    R->>TLD: Iterative Query: github.com IN A (RD=0)
    TLD-->>R: Referral: github.com NS -> dns1.p08.nsone.net
    R->>Auth: Iterative Query: github.com IN A (RD=0)
    Auth-->>R: Authoritative Answer: 140.82.121.4 (AA=1, TTL 60s)
    Note over R: Store in cache for 60s
    R-->>B: Final Response: 140.82.121.4 (NOERROR)
```

---

## Application Modules

| Module | Route | Purpose | Data Source |
| :--- | :--- | :--- | :--- |
| **Home** | `/` | Public landing page, live DNS departure board, topology preview, and cache benchmark | Public (`ProtectedLink` -> `/login`) |
| **Dashboard** | `/dashboard` | Per-user KPIs, quick-lookup domain cells, query activity chart, and recent operations | Live API + `user_id` DB |
| **DNS Lookup** | `/lookup` | Real queries for `A`, `AAAA`, `CNAME`, `MX`, `NS`, `TXT`, `SOA`, `PTR` against public resolvers | Live `dnspython` |
| **Visualizer** | `/visualizer` | Interactive 6-node React Flow topology with Play/Pause/Step and Recursive vs. Iterative modes | Educational Simulation |
| **Cache Lab** | `/cache` | Live TTL countdowns, HIT/MISS stats, TTL overrides, expiration trigger, and MISS vs. HIT benchmark | Backend TTL Cache |
| **Record Explorer** | `/records` | Multi-type forward record inspection with parsed MX priorities and SOA zone timers | Live `dnspython` |
| **Failure Lab** | `/failures` | Isolated simulation of Timeout, Unavailable Resolver, `NXDOMAIN`, `SERVFAIL`, Expired Cache, CNAME loops | Educational Simulation |
| **Analytics** | `/analytics` | Top domains, record distribution, and success/failure time series (empty state when 0 queries) | Persisted `dns_queries` |
| **Settings** | `/settings` | Per-user default public resolver, record type, cache TTL override, and simulation speed | Per-user `application_settings` |

---

## Database Schema & Security

SQL migrations live in [`database/`](database) and enforce Row Level Security (RLS) across all tables:

```mermaid
erDiagram
    USERS ||--o{ USER_SESSIONS : "owns"
    USERS ||--o{ DNS_QUERIES : "owns"
    USERS ||--o{ SIMULATION_SESSIONS : "owns"
    USERS ||--o{ APPLICATION_SETTINGS : "configures"

    USERS {
        uuid id PK
        varchar full_name
        varchar email UK
        text password_hash
        varchar role
    }
    USER_SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
    }
    DNS_QUERIES {
        uuid id PK
        uuid user_id FK
        varchar domain
        varchar record_type
        varchar response_status
        float latency_ms
        varchar source_type
    }
    DNS_CACHE {
        uuid id PK
        varchar domain
        varchar record_type
        jsonb response_data
        int ttl_seconds
        timestamptz expires_at
    }
    SIMULATION_SESSIONS {
        uuid id PK
        uuid user_id FK
        varchar domain
        varchar resolution_mode
        jsonb simulation_data
    }
    APPLICATION_SETTINGS {
        uuid id PK
        uuid user_id FK
        varchar setting_key
        jsonb setting_value
    }
```

Apply migrations in order inside the **Supabase SQL Editor** (or `psql`):
1. [`database/schema.sql`](database/schema.sql) — Core DNS tables (`dns_queries`, `dns_cache`, `simulation_sessions`, `application_settings`)
2. [`database/002_auth_users.sql`](database/002_auth_users.sql) — `users` and `user_sessions` tables with RLS
3. [`database/003_user_ownership.sql`](database/003_user_ownership.sql) — `user_id` foreign keys, per-user settings uniqueness, and strict RLS

> **Security Guardrails**:
> - Passwords use **PBKDF2-HMAC-SHA256** (100,000 iterations + per-user random salt); bearer tokens are stored as **SHA-256** hashes.
> - [`backend/app/validators.py`](backend/app/validators.py) rejects private, loopback (`127.0.0.0/8`, `::1`), link-local, and `.local`/`.internal` targets to prevent SSRF.
> - Cross-user access to `/api/analytics/queries/{id}` or `?user_id=<other>` returns `HTTP 403 Forbidden`.

---

## Local Setup & Commands

### 1. Environment Configuration
- **Backend** (`backend/.env` from [`backend/.env.example`](backend/.env.example)):
  ```env
  APP_ENV=development
  HOST=0.0.0.0
  PORT=8000
  CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
  DATABASE_URL=
  DEFAULT_DNS_RESOLVER=8.8.8.8
  DNS_TIMEOUT_SECONDS=5.0
  ```
- **Frontend** (`frontend/.env` from [`frontend/.env.example`](frontend/.env.example)):
  ```env
  VITE_API_BASE_URL=http://localhost:8000
  VITE_SUPABASE_URL=
  VITE_SUPABASE_ANON_KEY=
  ```
  *(Never place Supabase `service_role` keys or database passwords in `frontend/.env`.)*

### 2. Run Backend & Frontend
```powershell
# Backend (FastAPI)
cd backend
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000

# Frontend (React + Vite)
cd frontend
npm install
npm run dev
```
- **App**: `http://localhost:5173`
- **OpenAPI Docs**: `http://localhost:8000/docs`

### 3. Automated Testing
```powershell
# Backend test suite (13 pytest tests)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend typecheck & production build
cd frontend
npx tsc -b --noEmit
npm run build
```

---

## API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health, DB status, persistence mode |
| `POST` | `/api/auth/signup` | Public | Register user account & issue bearer token |
| `POST` | `/api/auth/login` | Public | Authenticate user & issue bearer token |
| `GET` | `/api/auth/me` | Bearer | Return authenticated user profile |
| `POST` | `/api/auth/logout` | Bearer | Revoke current session token |
| `GET` | `/api/dns/lookup` | Bearer | Live DNS lookup (`?domain=&type=&resolver=&bypass_cache=`) |
| `POST` | `/api/dns/simulate` | Bearer | Recursive or iterative educational resolution flow |
| `GET` / `DELETE` | `/api/dns/cache` | Bearer | List or clear backend DNS cache entries |
| `GET` | `/api/dns/cache/stats` | Bearer | Cache hits, misses, and hit rate |
| `POST` | `/api/dns/cache/configure` | Bearer | Toggle cache or set TTL override |
| `POST` | `/api/dns/cache/expire` | Bearer | Expire cached entries for testing |
| `POST` | `/api/dns/cache/compare` | Bearer | Benchmark uncached (`MISS`) vs. cached (`HIT`) latency |
| `POST` | `/api/dns/failure-simulation` | Bearer | Isolated DNS failure scenario simulation |
| `GET` | `/api/analytics/overview` | Bearer | Per-user query & cache summary |
| `GET` | `/api/analytics/queries` | Bearer | Per-user query history (`403` on cross-user access) |
| `GET` | `/api/analytics/distribution` | Bearer | Top domains, record types, and time series |
| `GET` / `PUT` | `/api/settings` | Bearer | Per-user resolver, cache, and speed settings |

---

## CI/CD PIPELINE AND DEPLOYMENT

DomainFlow uses **GitHub Actions** for Continuous Integration and **Vercel CLI** (gated on CI completion) for Continuous Deployment of the React/Vite frontend.

```mermaid
flowchart TD
    Push["Push / PR targeting main"] --> CI["CI Workflow (.github/workflows/ci.yml)"]
    CI --> FE["Frontend CI (npm ci, tsc, ESLint, vite build)"]
    CI --> BE["Backend CI (pip, compileall, FastAPI import, pytest)"]
    CI --> SEC["Security & DB Validation (env check, secret scan, SQL migrations)"]

    FE & BE & SEC --> Gate{"All CI Checks Passed?"}
    Gate -- "No" --> Fail["Block Merge & Deployment"]
    Gate -- "Yes (Same-Repo PR)" --> Preview["Preview Deploy (.github/workflows/preview-deploy.yml)"]
    Gate -- "Yes (Push to main)" --> Prod["Production Deploy (.github/workflows/production-deploy.yml)"]
```

### Workflows
1. **[`.github/workflows/ci.yml`](.github/workflows/ci.yml)**: Runs `Frontend CI`, `Backend CI`, and `Security & Database Validation` with `contents: read` permissions.
2. **[`.github/workflows/preview-deploy.yml`](.github/workflows/preview-deploy.yml)**: Triggered via `workflow_run` only on same-repository PRs (`head_repository.full_name == github.repository`) after `CI` succeeds.
3. **[`.github/workflows/production-deploy.yml`](.github/workflows/production-deploy.yml)**: Triggered via `workflow_run` only on pushes to `main` after `CI` succeeds (`cancel-in-progress: false`, enforces `VITE_API_BASE_URL`).

### Required GitHub Secrets & Variables
Configure in **GitHub Repository → Settings → Secrets and variables → Actions**:
- **Secrets**: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- **Variables**: `VITE_API_BASE_URL` (HTTPS URL of the deployed FastAPI backend — required for production builds), `VITE_SUPABASE_URL` *(optional)*, `VITE_SUPABASE_ANON_KEY` *(optional, public anon key only)*

### Backend Hosting & Branch Protection
- **FastAPI Backend**: Deploying `frontend/` to Vercel ([`frontend/vercel.json`](frontend/vercel.json)) does **not** deploy `backend/`. Host `backend/` on a Python runtime (e.g., Railway, Render, Fly.io, Cloud Run) running `uvicorn app.main:app --host 0.0.0.0 --port $PORT` with `CORS_ORIGINS` set to your Vercel domain.
- **Branch Protection**: Require `Frontend CI`, `Backend CI`, and `Security & Database Validation` before merging into `main`.
