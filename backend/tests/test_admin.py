from datetime import datetime, timedelta, timezone

import pytest

from tests.helpers import API, create_booking


@pytest.fixture
def bookings(client, customer_headers, other_headers, admin_headers, service):
    a = create_booking(client, customer_headers, service.id, days=2)
    b = create_booking(client, other_headers, service.id, days=5)
    c = create_booking(client, customer_headers, service.id, days=8)
    client.patch(f"{API}/admin/bookings/{b['id']}/status", headers=admin_headers, json={"status": "CONFIRMED"})
    return a, b, c


def _day(days: int) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).date().isoformat()


def test_admin_lists_all_bookings(client, admin_headers, bookings):
    body = client.get(f"{API}/admin/bookings", headers=admin_headers).json()
    assert body["total"] == 3
    # default order: newest scheduled first
    assert [b["id"] for b in body["items"]] == [bookings[2]["id"], bookings[1]["id"], bookings[0]["id"]]


def test_admin_filters_by_status(client, admin_headers, bookings):
    body = client.get(f"{API}/admin/bookings", headers=admin_headers, params={"status": "CONFIRMED"}).json()
    assert [b["id"] for b in body["items"]] == [bookings[1]["id"]]


def test_admin_filters_by_date_range(client, admin_headers, bookings):
    params = {"date_from": _day(4), "date_to": _day(8)}
    body = client.get(f"{API}/admin/bookings", headers=admin_headers, params=params).json()
    assert {b["id"] for b in body["items"]} == {bookings[1]["id"], bookings[2]["id"]}


def test_admin_filters_by_user(client, admin_headers, bookings, customer):
    body = client.get(f"{API}/admin/bookings", headers=admin_headers, params={"user_id": customer.id}).json()
    assert body["total"] == 2


def test_admin_booking_list_sort_and_paginate(client, admin_headers, bookings):
    params = {"sort_by": "scheduled_at", "sort_order": "asc", "size": 2, "page": 2}
    body = client.get(f"{API}/admin/bookings", headers=admin_headers, params=params).json()
    assert [b["id"] for b in body["items"]] == [bookings[2]["id"]]
    assert body["pages"] == 2


def test_invalid_date_range_returns_422(client, admin_headers):
    params = {"date_from": "2027-01-02", "date_to": "2027-01-01"}
    assert client.get(f"{API}/admin/bookings", headers=admin_headers, params=params).status_code == 422


def test_admin_booking_detail_includes_user_and_service(client, admin_headers, bookings, customer, service):
    body = client.get(f"{API}/admin/bookings/{bookings[0]['id']}", headers=admin_headers).json()
    assert body["user"]["email"] == customer.email
    assert body["service"]["name"] == service.name


def test_admin_lists_and_filters_users(client, admin_headers, customer, other_customer):
    body = client.get(f"{API}/admin/users", headers=admin_headers).json()
    assert body["total"] == 3
    body = client.get(f"{API}/admin/users", headers=admin_headers, params={"role": "ADMIN"}).json()
    assert [u["role"] for u in body["items"]] == ["ADMIN"]
    body = client.get(f"{API}/admin/users", headers=admin_headers, params={"search": "other"}).json()
    assert [u["email"] for u in body["items"]] == ["other@test.com"]


def test_admin_stats(client, admin_headers, bookings, db):
    from tests.conftest import make_service

    make_service(db, "Paused", is_active=False)
    body = client.get(f"{API}/admin/stats", headers=admin_headers).json()
    assert body["total_bookings"] == 3
    assert body["bookings_by_status"] == {
        "PENDING": 2, "CONFIRMED": 1, "IN_PROGRESS": 0, "COMPLETED": 0, "CANCELLED": 0,
    }
    assert (body["total_services"], body["active_services"]) == (2, 1)
    assert body["total_customers"] == 2


@pytest.mark.parametrize(
    ("method", "path"),
    [("get", "/admin/stats"), ("get", "/admin/bookings"), ("get", "/admin/bookings/1"), ("get", "/admin/users")],
)
def test_customer_gets_403_on_admin_endpoints(client, customer_headers, method, path):
    assert getattr(client, method)(f"{API}{path}", headers=customer_headers).status_code == 403


def test_anonymous_gets_401_on_admin_endpoints(client):
    assert client.get(f"{API}/admin/bookings").status_code == 401
