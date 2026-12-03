# Service Booking & Order Management System

[![CI](https://github.com/pankajhamal/Service-Booking-and-Order-Management-System/actions/workflows/ci.yml/badge.svg)](https://github.com/pankajhamal/Service-Booking-and-Order-Management-System/actions/workflows/ci.yml)

Customers browse services, book a date and time, and manage their bookings. Admins manage services and move bookings through their lifecycle.

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2 |
| Database | PostgreSQL 16 |
| Auth | JWT, bcrypt, role-based access (Customer / Admin) |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Router, React Hook Form + Zod |
| Testing / DevOps | Pytest, Docker Compose, GitHub Actions |

## Screenshots

| Customer | Admin |
|---|---|
| ![Services](docs/screenshots/01-services.png) | ![Admin dashboard](docs/screenshots/09-admin-dashboard.png) |
| ![My bookings](docs/screenshots/07-my-bookings.png) | ![Admin bookings](docs/screenshots/12-admin-bookings.png) |
| ![Slot taken](docs/screenshots/06-booking-slot-taken.png) | ![Booking status](docs/screenshots/13-admin-booking-status.png) |

More in [`docs/screenshots`](docs/screenshots).

## Quick start (Docker)

```bash
git clone https://github.com/pankajhamal/Service-Booking-and-Order-Management-System.git
cd Service-Booking-and-Order-Management-System
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- API docs (Swagger): http://localhost:8000/docs

Migrations and demo data are applied automatically on startup.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin@123` |
| Customer | `customer@example.com` | `Customer@123` |

## Running without Docker

```bash
# Database
docker compose up -d db

# Backend (Python 3.12)
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export DATABASE_URL=postgresql+psycopg://booking:booking@localhost:5433/booking_db
alembic upgrade head
python -m scripts.seed
uvicorn app.main:app --reload

# Frontend
cd frontend
cp .env.example .env
npm install && npm run dev
```

## Tests

```bash
docker compose exec backend pytest -v
```

87 tests cover auth, role access, service CRUD and filters, bookings, double-booking (including concurrent requests) and every booking status transition. They run against a separate test database. CI runs the tests, the frontend lint and build, and the Docker build on every push.

## Architecture

### Backend

The backend is split into layers. Each layer has one job and only calls the layer below it.

```mermaid
flowchart LR
    Client([Client]) --> Routes["Routes<br/>api/v1"]
    Routes --> Services["Services<br/>business logic"]
    Services --> Models["Models<br/>SQLAlchemy"]
    Models --> DB[(PostgreSQL)]
    Deps["Dependencies<br/>DB session, current user, admin check"] -.-> Routes
    Schemas["Schemas<br/>Pydantic validation"] -.-> Routes
    Services -. "raise AppError" .-> Errors["Error handlers<br/>JSON error response"]
```

| Layer | Folder | Responsibility |
|---|---|---|
| Routes | `api/v1/` | Define endpoints, validate the request with schemas, call one service function. No business logic. |
| Dependencies | `core/dependencies.py` | Give each request a DB session, decode the JWT to get the current user, block non-admins (`require_admin`). |
| Schemas | `schemas/` | Pydantic models for request bodies, query filters and responses (e.g. responses never include password hashes). |
| Services | `services/` | Business rules: booking status transitions, ownership checks, double-booking handling, transactions. |
| Models | `models/` | Database tables, relationships and constraints. Booking status rules live in `models/booking.py`. |
| Core | `core/` | Settings from environment variables, password hashing and JWT, custom exceptions and central error handlers. |
| DB | `db/` | Engine and session setup, base model with timestamps, pagination helper. |

**Example: an admin updates a booking status**

1. `PATCH /admin/bookings/{id}/status` reaches `api/v1/admin.py`.
2. Dependencies check the token and that the user is an admin; the body is validated by `BookingStatusUpdate`.
3. `booking_service.update_booking_status` locks the booking row, checks the transition is allowed, and saves it.
4. An invalid transition raises `BadRequestError`, which the error handler returns as a 400 `{"error": {...}}` response.

### Folder structure

```
backend/app/
├── api/v1/     # auth, services, bookings, admin routes
├── core/       # config, security, dependencies, exceptions, error handlers
├── db/         # session, base model, pagination
├── models/     # User, Service, Booking
├── schemas/    # request/response models
├── services/   # business logic
└── main.py     # creates the app: CORS, logging, error handlers, routers
frontend/src/
├── api/        # Axios client and API calls
├── components/ # reusable UI, layout, protected routes
├── context/    # auth state
├── pages/      # customer and admin pages
└── hooks/, types/, utils/
```

## Database design

```mermaid
erDiagram
    USERS ||--o{ BOOKINGS : "places"
    SERVICES ||--o{ BOOKINGS : "is booked in"

    USERS {
        int id PK
        varchar email UK
        varchar full_name
        varchar hashed_password
        enum role "CUSTOMER | ADMIN"
        bool is_active
        timestamptz created_at
        timestamptz updated_at
    }

    SERVICES {
        int id PK
        varchar name UK
        text description
        numeric price "CHECK >= 0"
        int duration_minutes "CHECK > 0"
        bool is_active "false = deactivated"
        timestamptz created_at
        timestamptz updated_at
    }

    BOOKINGS {
        int id PK
        int user_id FK
        int service_id FK
        timestamptz scheduled_at
        text notes
        enum status
        numeric price_at_booking
        timestamptz created_at
        timestamptz updated_at
    }
```

- A user has many bookings, and a service has many bookings.
- Deleting a service only deactivates it, so booking history is kept.
- A unique index on `(service_id, scheduled_at)` for non-cancelled bookings prevents double-booking.

## Booking lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> CONFIRMED
    PENDING --> CANCELLED
    CONFIRMED --> IN_PROGRESS
    CONFIRMED --> CANCELLED
    IN_PROGRESS --> COMPLETED
    COMPLETED --> [*]
    CANCELLED --> [*]
```

Admins change the status; any other transition is rejected. Customers can cancel their own bookings while they are PENDING or CONFIRMED. COMPLETED and CANCELLED are final.

## API

Full documentation: http://localhost:8000/docs. Base path: `/api/v1`.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/register`, `/auth/login` | Public |
| GET | `/auth/me` | Logged in |
| GET | `/services`, `/services/{id}` | Public |
| POST / PATCH / DELETE | `/services`, `/services/{id}` | Admin |
| POST / GET | `/bookings` (create, list own) | Logged in |
| GET | `/bookings/{id}` | Logged in (own bookings only) |
| POST | `/bookings/{id}/cancel` | Logged in (own bookings only) |
| GET | `/admin/bookings`, `/admin/bookings/{id}`, `/admin/users`, `/admin/stats` | Admin |
| PATCH | `/admin/bookings/{id}/status` | Admin |

List endpoints support pagination (`page`, `size`), filters and sorting.
