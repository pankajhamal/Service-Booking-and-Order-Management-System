"""Shared test fixtures.

Tests run against a separate PostgreSQL database (`<db>_test`) so development
data is never touched. Postgres (not SQLite) is used because the double-booking
rule relies on a Postgres partial unique index.
"""
from collections.abc import Generator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401  (register models on Base.metadata)
from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.db.base import Base
from app.db.session import get_db
from app.main import app
from app.models import Service, User, UserRole

PASSWORD = "Password123"

_dev_url = make_url(settings.DATABASE_URL)
TEST_DATABASE_URL = _dev_url.set(database=f"{_dev_url.database}_test")


def _create_test_database() -> None:
    admin_engine = create_engine(_dev_url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin_engine.connect() as conn:
        exists = conn.scalar(text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": TEST_DATABASE_URL.database})
        if not exists:
            conn.execute(text(f'CREATE DATABASE "{TEST_DATABASE_URL.database}"'))
    admin_engine.dispose()


_create_test_database()
engine = create_engine(TEST_DATABASE_URL)
TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


@pytest.fixture(scope="session", autouse=True)
def _schema() -> Generator[None, None, None]:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture(autouse=True)
def _clean_tables() -> Generator[None, None, None]:
    """Every test starts with empty tables."""
    yield
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    with engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


# ---------- data helpers ----------

def make_user(db: Session, email: str, role: UserRole = UserRole.CUSTOMER, is_active: bool = True) -> User:
    user = User(
        email=email,
        full_name=email.split("@")[0].title(),
        hashed_password=hash_password(PASSWORD),
        role=role,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    return user


def make_service(db: Session, name: str = "Home Cleaning", price: str = "50.00", is_active: bool = True) -> Service:
    service = Service(
        name=name, description=f"{name} description", price=Decimal(price), duration_minutes=60, is_active=is_active
    )
    db.add(service)
    db.commit()
    return service


def auth_header(user: User) -> dict[str, str]:
    token, _ = create_access_token(user.id, user.role.value)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin(db: Session) -> User:
    return make_user(db, "admin@test.com", UserRole.ADMIN)


@pytest.fixture
def customer(db: Session) -> User:
    return make_user(db, "customer@test.com")


@pytest.fixture
def other_customer(db: Session) -> User:
    return make_user(db, "other@test.com")


@pytest.fixture
def admin_headers(admin: User) -> dict[str, str]:
    return auth_header(admin)


@pytest.fixture
def customer_headers(customer: User) -> dict[str, str]:
    return auth_header(customer)


@pytest.fixture
def other_headers(other_customer: User) -> dict[str, str]:
    return auth_header(other_customer)


@pytest.fixture
def service(db: Session) -> Service:
    return make_service(db)
