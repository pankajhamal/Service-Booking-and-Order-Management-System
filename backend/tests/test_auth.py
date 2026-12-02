from datetime import datetime, timedelta, timezone

from jose import jwt

from app.core.config import settings
from tests.conftest import PASSWORD, make_user
from tests.helpers import API


def test_register_creates_customer_with_normalized_email(client):
    resp = client.post(
        f"{API}/auth/register",
        json={"email": "New.User@Example.com", "full_name": "  New User ", "password": "secret123"},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["email"] == "new.user@example.com"
    assert body["full_name"] == "New User"
    assert body["role"] == "CUSTOMER"
    assert "password" not in body and "hashed_password" not in body


def test_register_duplicate_email_returns_409(client, customer):
    resp = client.post(
        f"{API}/auth/register",
        json={"email": "CUSTOMER@test.com", "full_name": "Copy", "password": "secret123"},
    )
    assert resp.status_code == 409
    assert resp.json()["error"]["code"] == "conflict"


def test_register_validation_errors_list_each_field(client):
    resp = client.post(f"{API}/auth/register", json={"email": "bad", "full_name": "A", "password": "short"})
    assert resp.status_code == 422
    fields = {d["field"] for d in resp.json()["error"]["details"]}
    assert fields == {"email", "full_name", "password"}


def test_register_rejects_password_without_digit(client):
    resp = client.post(
        f"{API}/auth/register", json={"email": "a@b.com", "full_name": "Abc", "password": "onlyletters"}
    )
    assert resp.status_code == 422


def test_login_returns_token_and_user(client, customer):
    resp = client.post(f"{API}/auth/login", json={"email": customer.email, "password": PASSWORD})
    assert resp.status_code == 200
    body = resp.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    assert body["user"]["email"] == customer.email


def test_login_wrong_password_and_unknown_email_give_same_error(client, customer):
    wrong = client.post(f"{API}/auth/login", json={"email": customer.email, "password": "Wrong1234"})
    unknown = client.post(f"{API}/auth/login", json={"email": "nobody@test.com", "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["error"]["message"] == unknown.json()["error"]["message"]


def test_login_inactive_user_rejected(client, db):
    make_user(db, "inactive@test.com", is_active=False)
    resp = client.post(f"{API}/auth/login", json={"email": "inactive@test.com", "password": PASSWORD})
    assert resp.status_code == 401


def test_me_returns_current_user(client, customer, customer_headers):
    resp = client.get(f"{API}/auth/me", headers=customer_headers)
    assert resp.status_code == 200
    assert resp.json()["id"] == customer.id


def test_me_without_token_returns_401(client):
    resp = client.get(f"{API}/auth/me")
    assert resp.status_code == 401
    assert resp.headers["www-authenticate"] == "Bearer"


def test_me_with_invalid_token_returns_401(client):
    resp = client.get(f"{API}/auth/me", headers={"Authorization": "Bearer not.a.token"})
    assert resp.status_code == 401
    assert resp.json()["error"]["message"] == "Invalid token"


def test_me_with_expired_token_returns_401(client, customer):
    expired = jwt.encode(
        {"sub": str(customer.id), "role": "CUSTOMER", "type": "access",
         "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    resp = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {expired}"})
    assert resp.status_code == 401
    assert resp.json()["error"]["message"] == "Token has expired"


def test_token_signed_with_wrong_key_rejected(client, customer):
    forged = jwt.encode(
        {"sub": str(customer.id), "role": "ADMIN", "type": "access",
         "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "not-the-real-secret",
        algorithm=settings.JWT_ALGORITHM,
    )
    resp = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert resp.status_code == 401


def test_deactivated_user_token_stops_working(client, db, customer, customer_headers):
    customer.is_active = False
    db.commit()
    resp = client.get(f"{API}/auth/me", headers=customer_headers)
    assert resp.status_code == 401
