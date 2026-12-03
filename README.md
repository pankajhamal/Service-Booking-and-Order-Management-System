# Service Booking & Order Management System

[![CI](https://github.com/pankajhamal/Service-Booking-and-Order-Management-System/actions/workflows/ci.yml/badge.svg)](https://github.com/pankajhamal/Service-Booking-and-Order-Management-System/actions/workflows/ci.yml)

A full-stack app where customers browse services, book a date and time, and manage their bookings, while administrators manage the service catalog and move bookings through their lifecycle.

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2 |
| Database | PostgreSQL 16 |
| Auth | JWT (HS256) access tokens, bcrypt password hashing, role-based access (Customer / Admin) |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, React Hook Form + Zod, Axios |
| Testing | Pytest (87 tests against a real PostgreSQL test database) |
| DevOps | Docker, Docker Compose, nginx, GitHub Actions CI |

---

## Contents

- [Screenshots](#screenshots)
- [Quick start (Docker)](#quick-start-docker)
- [Demo accounts](#demo-accounts)
- [Running without Docker](#running-without-docker)
- [Running the tests](#running-the-tests)
- [Architecture](#architecture)
- [Database design](#database-design)
- [Booking lifecycle](#booking-lifecycle)
- [API](#api)
- [Technical decisions](#technical-decisions)
- [Configuration](#configuration)
- [Possible improvements](#possible-improvements)

---

## Screenshots

| Customer | Admin |
|---|---|
| **Browse services** (search, price filter, sort)<br>![Services](docs/screenshots/01-services.png) | **Admin dashboard** (counts by status, latest bookings)<br>![Admin dashboard](docs/screenshots/09-admin-dashboard.png) |
| **Customer dashboard**<br>![Customer dashboard](docs/screenshots/05-customer-dashboard.png) | **Manage services** (create, edit, deactivate/activate)<br>![Admin services](docs/screenshots/10-admin-services.png) |
| **My bookings** (status tabs, cancel)<br>![My bookings](docs/screenshots/07-my-bookings.png) | **Manage bookings** (filter by status and date)<br>![Admin bookings](docs/screenshots/12-admin-bookings.png) |
| **Double-booking rejected** (409 from the API)<br>![Slot taken](docs/screenshots/06-booking-slot-taken.png) | **Status update**: only allowed next statuses are offered<br>![Booking status](docs/screenshots/13-admin-booking-status.png) |

<details>
<summary>More: validation, confirmation dialogs, service details, mobile</summary>

| | |
|---|---|
| **Login validation**<br>![Login validation](docs/screenshots/03-login-validation.png) | **Registration validation**<br>![Register validation](docs/screenshots/04-register-validation.png) |
| **Service form validation**<br>![Service form](docs/screenshots/11-admin-service-form-validation.png) | **Cancel confirmation**<br>![Cancel dialog](docs/screenshots/08-cancel-confirm.png) |
| **Service details**<br>![Service detail](docs/screenshots/02-service-detail.png) | **Mobile layout**<br><img src="docs/screenshots/14-mobile.png" alt="Mobile" width="260"> |

</details>

## Quick start (Docker)

Requirements: Docker with Docker Compose.

```bash
git clone https://github.com/pankajhamal/Service-Booking-and-Order-Management-System.git
cd Service-Booking-and-Order-Management-System
cp .env.example .env
docker compose up --build
```

| What | URL |
|---|---|
| Frontend | http://localhost:5173 |
| API | http://localhost:8000/api/v1 |
| Swagger docs | http://localhost:8000/docs |

On startup the backend applies the database migrations and (with `SEED_DEMO_DATA=true`) creates the demo accounts and five sample services. Seeding is idempotent, so restarts don't duplicate anything.

> Postgres is exposed on host port **5433** (not 5432) to avoid clashing with a locally installed Postgres. Change `POSTGRES_PORT` in `.env` if you need another port.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@123` |
| Customer | `customer@example.com` | `Customer@123` |

The login page has **Fill Customer** / **Fill Admin** buttons. You can also register a new customer account. Admin accounts can't be self-registered.

## Running without Docker

Useful for development with hot reload. Python 3.12 and Node 22 are recommended.

**1. Database:** start just Postgres from Compose (or point `DATABASE_URL` at your own server):

```bash
cp .env.example .env
docker compose up -d db
```

**2. Backend:**

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# .env uses the Docker hostname "db"; from your machine the database is on localhost:5433
export DATABASE_URL=postgresql+psycopg://booking:booking@localhost:5433/booking_db

alembic upgrade head        # create tables
python -m scripts.seed      # demo accounts and services
uvicorn app.main:app --reload --port 8000
```

**3. Frontend:**

```bash
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:8000/api/v1
npm install
npm run dev                 # http://localhost:5173
```

## Running the tests

```bash
# With Docker
docker compose exec backend pytest -v

# Without Docker (inside backend/, venv active, DATABASE_URL exported as above)
pytest -v
```

Tests run against a separate database (`booking_db_test`) that is created automatically, so development data is never touched. Every test starts with empty tables.

| File | Covers |
|---|---|
| `test_auth.py` | Registration, duplicate emails, password rules, login, missing / invalid / expired / forged tokens, deactivated users |
| `test_services.py` | Active-only listing for customers, search, price filter, sort, pagination, admin-only CRUD, duplicate names, soft delete |
| `test_bookings.py` | Creating bookings, past dates, inactive services, double-booking, **concurrent bookings for one slot**, price snapshot, ownership checks, cancellation rules |
| `test_booking_transitions.py` | Every one of the 20 possible status changes (allowed or rejected), plus the transition list returned to the UI |
| `test_admin.py` | Booking filters (status, date range, user), sorting, pagination, user list, dashboard stats, 401/403 on admin endpoints |

Frontend checks: `npm run lint` (oxlint) and `npm run build` (TypeScript type check and production build).

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push to `main` and on every pull request, with three parallel jobs:

| Job | Steps |
|---|---|
| Backend | Start PostgreSQL 16 → install dependencies → `alembic upgrade head` on an empty database → `alembic check` (models and migrations in sync) → `pytest` |
| Frontend | `npm ci` → `npm run lint` → `npm run build` (type check + production build) |
| Docker | `docker compose build`, to make sure all images build |

---

## Architecture

```
.
├── backend/
│   ├── app/
│   │   ├── api/v1/        # Route handlers: HTTP in/out only, no business logic
│   │   ├── core/          # Settings, JWT/password security, auth dependencies, exceptions, error handlers
│   │   ├── db/            # Engine/session, declarative base + timestamp mixin, pagination helper
│   │   ├── models/        # SQLAlchemy models (User, Service, Booking) + booking status rules
│   │   ├── schemas/       # Pydantic request/response models and query-param models
│   │   ├── services/      # Business logic and database access
│   │   └── main.py        # App factory: CORS, logging, error handlers, routers
│   ├── alembic/           # Database migrations
│   ├── scripts/seed.py    # Idempotent demo data
│   └── tests/             # Pytest suite
├── frontend/
│   └── src/
│       ├── api/           # Axios client (token + 401 handling) and one module per backend area
│       ├── components/    # ui/ (Button, Input, Modal, Pagination, StatusBadge…), layout/, routing/ (route guards)
│       ├── context/       # AuthContext: current user, login, register, logout
│       ├── hooks/         # useFetch (loading/error/reload), useDebounce
│       ├── pages/         # One component per screen; admin/ for admin screens
│       ├── types/         # TypeScript types mirroring the backend schemas
│       └── utils/         # Formatting, error-message extraction, role-based paths
└── docker-compose.yml     # db + backend + frontend
```

### Request flow (backend)

```
HTTP request
  → api/v1/*.py         validates input (Pydantic), resolves dependencies (DB session, current user, role)
  → services/*.py       business rules, queries, transactions; raises AppError subclasses
  → models/*.py         SQLAlchemy ORM → PostgreSQL
  ← schemas/*.py        response model shapes and filters the output (e.g. never returns password hashes)
  ← core/error_handlers turns any exception into the standard error JSON
```

Route handlers stay thin (usually one line). Services don't know about HTTP; they raise domain errors such as `NotFoundError` or `ConflictError`, which one central handler maps to status codes.

### Frontend structure

- **Routing and access control:** `ProtectedRoute role="CUSTOMER" | "ADMIN"` wraps role-specific routes. `GuestRoute` keeps logged-in users away from login/register and sends them back to the page that required login.
- **Auth:** the JWT is stored in `localStorage`. On page load the token is checked with `/auth/me`. Any 401 from the API clears the token and logs the user out.
- **Data loading:** `useFetch` handles loading, error, retry and out-of-order responses. Every page shows a loading spinner, an error with **Try again**, and an empty state.
- **Forms:** Zod schemas mirror the backend validation rules. Server-side errors (such as "time slot already booked") appear inside the form.

---

## Database design

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "places"
    SERVICES ||--o{ BOOKINGS : "is booked in"

    USERS {
        int id PK
        varchar email UK "unique, indexed"
        varchar full_name
        varchar hashed_password "bcrypt"
        enum role "CUSTOMER | ADMIN"
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    SERVICES {
        int id PK
        varchar name UK "unique, indexed"
        text description
        numeric price "(10,2), CHECK >= 0"
        int duration_minutes "CHECK > 0"
        bool is_active "indexed; false = soft deleted"
        timestamptz created_at
        timestamptz updated_at
    }

    BOOKINGS {
        int id PK
        int user_id FK "ON DELETE CASCADE, indexed"
        int service_id FK "ON DELETE RESTRICT, indexed"
        timestamptz scheduled_at
        text notes "nullable"
        enum status "PENDING | CONFIRMED | IN_PROGRESS | COMPLETED | CANCELLED"
        numeric price_at_booking "(10,2)"
        timestamptz created_at
        timestamptz updated_at
    }
```

**Relationships**

- A **user** has many **bookings**; each booking belongs to exactly one user. Deleting a user deletes their bookings (`CASCADE`).
- A **service** has many **bookings**; each booking is for exactly one service. A service with bookings can't be hard-deleted (`RESTRICT`), which is why "delete" in the API is a soft delete (`is_active = false`).
- Users and services are therefore many-to-many, with `bookings` as the association table carrying its own data (time, status, price, notes).

**Constraints and indexes**

| Name | Purpose |
|---|---|
| `uq_bookings_service_slot_active` | Partial unique index on `(service_id, scheduled_at) WHERE status <> 'CANCELLED'`. A slot can't have two active bookings; a cancelled slot can be booked again. |
| `ix_bookings_status_scheduled_at` | Speeds up the admin booking list, which filters by status and date |
| `ck_services_price_non_negative`, `ck_services_duration_positive` | Invalid data is rejected by the database even if application validation were bypassed |
| Unique `users.email`, `services.name` | No duplicate accounts or service names |

All timestamps are timezone-aware (`timestamptz`). `created_at` and `updated_at` are set by the database.

The schema is created by one Alembic migration: `backend/alembic/versions/1c45db3eba8b_initial_schema.py`.

---

## Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: customer books
    PENDING --> CONFIRMED: admin
    PENDING --> CANCELLED: admin or customer
    CONFIRMED --> IN_PROGRESS: admin
    CONFIRMED --> CANCELLED: admin or customer
    IN_PROGRESS --> COMPLETED: admin
    COMPLETED --> [*]
    CANCELLED --> [*]
```

- The allowed transitions are defined once, in `ALLOWED_TRANSITIONS` (`backend/app/models/booking.py`). Anything else is rejected with **400** and the list of allowed next statuses.
- **COMPLETED** and **CANCELLED** are final. Reopening them would need an explicit admin process that isn't implemented.
- Customers can only **cancel**, only their **own** bookings, and only while PENDING or CONFIRMED.
- Every booking response includes `allowed_transitions`, so the admin UI only offers valid moves. The backend still enforces the rules on its own.

---

## API

Interactive documentation: **http://localhost:8000/docs** (Swagger UI). To try protected endpoints there, call `POST /auth/login`, copy `access_token`, click **Authorize** and paste it.

Base path: `/api/v1`. 🔓 public · 👤 any logged-in user · 🛡️ admin only

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | 🔓 | Create a customer account |
| POST | `/auth/login` | 🔓 | Returns a JWT access token and the user |
| GET | `/auth/me` | 👤 | Current user's profile |
| GET | `/services` | 🔓 | List services: `search`, `min_price`, `max_price`, `sort_by` (name/price/created_at), `sort_order`, `page`, `size`. Admins may add `include_inactive=true` |
| GET | `/services/{id}` | 🔓 | Service details (inactive services return 404 for non-admins) |
| POST | `/services` | 🛡️ | Create a service |
| PATCH | `/services/{id}` | 🛡️ | Partial update: details, price, availability (`is_active`) |
| DELETE | `/services/{id}` | 🛡️ | Soft delete (deactivate) |
| POST | `/bookings` | 👤 | Book a service: `service_id`, `scheduled_at` (future, ISO 8601), `notes` |
| GET | `/bookings` | 👤 | Own bookings: `status`, `date_from`, `date_to`, `sort_by`, `sort_order`, `page`, `size` |
| GET | `/bookings/{id}` | 👤 | One own booking (another user's booking returns 404) |
| POST | `/bookings/{id}/cancel` | 👤 | Cancel own booking (PENDING or CONFIRMED only) |
| GET | `/admin/stats` | 🛡️ | Dashboard counts |
| GET | `/admin/bookings` | 🛡️ | All bookings, with the same filters plus `user_id` and `service_id` |
| GET | `/admin/bookings/{id}` | 🛡️ | Booking details including customer and service |
| PATCH | `/admin/bookings/{id}/status` | 🛡️ | Change status (validated against the lifecycle) |
| GET | `/admin/users` | 🛡️ | List users: `role`, `search`, `page`, `size` |

**Paginated responses**

```json
{ "items": [ ... ], "total": 42, "page": 1, "size": 10, "pages": 5 }
```

**Errors.** Every error has the same shape:

```json
{ "error": { "code": "conflict", "message": "This time slot is already booked for this service", "details": null } }
```

| Status | `code` | When |
|---|---|---|
| 400 | `bad_request` | Business rule violated (e.g. invalid status transition) |
| 401 | `unauthorized` | Missing, invalid or expired token; wrong credentials |
| 403 | `forbidden` | Logged in but not allowed (customer calling an admin endpoint) |
| 404 | `not_found` | Resource doesn't exist or isn't visible to you |
| 409 | `conflict` | Duplicate email, duplicate service name, slot already booked |
| 422 | `validation_error` | Invalid input; `details` lists `{field, message}` for each problem |
| 500 | `internal_error` | Unexpected error (logged with stack trace; no internals exposed) |

---

## Technical decisions

**Layered backend (routes → services → models).** Business rules live in one place and can be tested without HTTP. Route handlers only wire up validation and dependencies.

**Double-booking prevention in the database.** A check-then-insert in Python has a race condition: two requests can both see the slot as free. The partial unique index makes PostgreSQL reject the second insert atomically, and the service turns the `IntegrityError` into a 409. A test sends four simultaneous requests for the same slot and checks that exactly one succeeds.

**Row locking for status changes.** Status updates and cancellations load the booking with `SELECT … FOR UPDATE`. If an admin confirms a booking while the customer cancels it, the two requests run one after the other, and the second is checked against the new status instead of overwriting it.

**Preventing unauthorized booking changes.**
- Customer endpoints always filter by the user ID from the JWT, never by an ID sent in the request.
- Another user's booking returns **404 rather than 403**, so booking IDs can't be probed.
- Status changes are admin-only; customers have a separate, narrower cancel endpoint.

**JWT validation.**
- The token carries the user ID, role, type and expiry, and is signed with `JWT_SECRET_KEY`.
- On every request the user is re-loaded from the database, so a deactivated user is locked out immediately even if their token hasn't expired.
- Expired and invalid tokens get distinct error messages.
- Login uses the same message for "unknown email" and "wrong password" to avoid revealing which emails are registered.

**Soft delete for services.** Bookings reference services, and booking history must remain readable. Deactivating hides the service from customers and blocks new bookings; it can be reactivated.

**Price snapshot.** `price_at_booking` stores the price when the customer booked, so later price changes don't rewrite past orders.

**No N+1 queries.** Booking lists load the user and service with `joinedload` (one SQL query per page). Pagination uses one `COUNT` and one page query. The admin dashboard gets its numbers from `/admin/stats` (three aggregate queries) instead of many list calls.

**Consistent errors.** A small hierarchy (`AppError` → `NotFoundError`, `ConflictError`, …) plus central handlers gives every error the same JSON shape. The frontend has a single function that turns errors into user-facing messages.

**Decimal money.** Prices are `NUMERIC(10,2)` in the database and `Decimal` in Python to avoid floating-point rounding. They're sent to the client as JSON numbers for convenience.

**Real PostgreSQL in tests.** The double-booking rule and row locking are PostgreSQL features. SQLite would let those tests pass without proving anything.

**Frontend.** No global state library is needed: auth is the only shared state (React Context), and pages load their own data with `useFetch`. Admin booking filters are kept in the URL, so they survive refresh and can be linked to (the dashboard's status bars link to filtered lists).

## Configuration

All configuration comes from environment variables (`.env`; see [`.env.example`](.env.example) and [`frontend/.env.example`](frontend/.env.example)).

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | — | SQLAlchemy URL (`postgresql+psycopg://…`) |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `booking` / `booking` / `booking_db` | Postgres container settings |
| `POSTGRES_PORT` | `5433` | Host port for Postgres |
| `JWT_SECRET_KEY` | — | **Change in production.** Generate with `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `JWT_ALGORITHM` | `HS256` | |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `60` | Token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `LOG_LEVEL` | `INFO` | |
| `SEED_DEMO_DATA` | `true` | Create demo accounts and services on startup |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@example.com` / `Admin@123` | Seeded admin account |
| `VITE_API_URL` | `http://localhost:8000/api/v1` | API URL compiled into the frontend build |
| `FRONTEND_PORT` | `5173` | Host port for the frontend container |

## Possible improvements

- **Redis caching for service listings.** Cache `GET /services` responses keyed by their query parameters, with a short TTL, and clear the cached entries whenever an admin creates, updates or deactivates a service.
- **Refresh tokens.** Short-lived access tokens plus a rotating refresh token in an httpOnly cookie, instead of one 60-minute token in `localStorage`.
- **Overlap-aware scheduling.** Currently two bookings conflict only if they start at exactly the same time. A PostgreSQL exclusion constraint on `tstzrange(scheduled_at, scheduled_at + duration)` would also block overlapping bookings.
- **Notifications.** A background worker (e.g. Celery or ARQ with Redis) to email customers when a booking's status changes, or WebSockets for live status updates.
- **Scaling.** The API is stateless (JWT), so it can run as several instances behind a load balancer. Next steps would be a connection pooler (PgBouncer), read replicas for listing endpoints, and Redis caching as above.
