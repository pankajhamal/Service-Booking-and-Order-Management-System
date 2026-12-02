import threading

from app.models import BookingStatus
from app.schemas.booking import BookingCreate
from app.services import booking_service
from app.core.exceptions import ConflictError
from tests.conftest import TestingSessionLocal, make_service
from tests.helpers import API, create_booking, future_slot


def test_create_booking(client, customer, customer_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    assert booking["status"] == "PENDING"
    assert booking["price_at_booking"] == 50.0
    assert booking["service"]["id"] == service.id
    assert booking["user"]["id"] == customer.id
    assert booking["allowed_transitions"] == ["CONFIRMED", "CANCELLED"]


def test_booking_requires_login(client, service):
    resp = client.post(f"{API}/bookings", json={"service_id": service.id, "scheduled_at": future_slot()})
    assert resp.status_code == 401


def test_booking_in_the_past_rejected(client, customer_headers, service):
    resp = client.post(
        f"{API}/bookings", headers=customer_headers,
        json={"service_id": service.id, "scheduled_at": "2020-01-01T10:00:00Z"},
    )
    assert resp.status_code == 422


def test_cannot_book_missing_or_inactive_service(client, customer_headers, db):
    inactive = make_service(db, "Paused", is_active=False)
    for service_id in (inactive.id, 9999):
        resp = client.post(
            f"{API}/bookings", headers=customer_headers,
            json={"service_id": service_id, "scheduled_at": future_slot()},
        )
        assert resp.status_code == 404


def test_same_slot_cannot_be_double_booked(client, customer_headers, other_headers, service):
    create_booking(client, customer_headers, service.id)
    resp = client.post(
        f"{API}/bookings", headers=other_headers, json={"service_id": service.id, "scheduled_at": future_slot()}
    )
    assert resp.status_code == 409


def test_same_time_different_service_is_allowed(client, customer_headers, service, db):
    other_service = make_service(db, "Plumbing")
    create_booking(client, customer_headers, service.id)
    create_booking(client, customer_headers, other_service.id)


def test_cancelled_slot_can_be_booked_again(client, customer_headers, other_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    client.post(f"{API}/bookings/{booking['id']}/cancel", headers=customer_headers)
    create_booking(client, other_headers, service.id)


def test_concurrent_bookings_for_same_slot_only_one_succeeds(customer, other_customer, service):
    data = BookingCreate(service_id=service.id, scheduled_at=future_slot())
    results: list[str] = []
    barrier = threading.Barrier(4)

    def attempt(user):
        with TestingSessionLocal() as session:
            barrier.wait()
            try:
                booking_service.create_booking(session, user, data)
                results.append("created")
            except ConflictError:
                results.append("conflict")

    threads = [threading.Thread(target=attempt, args=(u,)) for u in (customer, other_customer) * 2]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results) == ["conflict", "conflict", "conflict", "created"]


def test_booking_keeps_price_after_service_price_changes(client, customer_headers, admin_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    client.patch(f"{API}/services/{service.id}", headers=admin_headers, json={"price": 99})
    resp = client.get(f"{API}/bookings/{booking['id']}", headers=customer_headers)
    assert resp.json()["price_at_booking"] == 50.0


def test_my_bookings_only_returns_own(client, customer_headers, other_headers, service):
    mine = create_booking(client, customer_headers, service.id, hour=9)
    create_booking(client, other_headers, service.id, hour=11)
    body = client.get(f"{API}/bookings", headers=customer_headers).json()
    assert body["total"] == 1
    assert body["items"][0]["id"] == mine["id"]


def test_my_bookings_filter_by_status(client, customer_headers, service):
    first = create_booking(client, customer_headers, service.id, hour=9)
    create_booking(client, customer_headers, service.id, hour=11)
    client.post(f"{API}/bookings/{first['id']}/cancel", headers=customer_headers)
    body = client.get(f"{API}/bookings", headers=customer_headers, params={"status": "CANCELLED"}).json()
    assert [b["id"] for b in body["items"]] == [first["id"]]


def test_cannot_view_or_cancel_another_users_booking(client, customer_headers, other_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    assert client.get(f"{API}/bookings/{booking['id']}", headers=other_headers).status_code == 404
    assert client.post(f"{API}/bookings/{booking['id']}/cancel", headers=other_headers).status_code == 404
    still = client.get(f"{API}/bookings/{booking['id']}", headers=customer_headers).json()
    assert still["status"] == "PENDING"


def test_customer_can_cancel_pending_and_confirmed(client, customer_headers, admin_headers, service):
    pending = create_booking(client, customer_headers, service.id, hour=9)
    confirmed = create_booking(client, customer_headers, service.id, hour=11)
    client.patch(f"{API}/admin/bookings/{confirmed['id']}/status", headers=admin_headers, json={"status": "CONFIRMED"})

    for booking in (pending, confirmed):
        resp = client.post(f"{API}/bookings/{booking['id']}/cancel", headers=customer_headers)
        assert resp.status_code == 200
        assert resp.json()["status"] == BookingStatus.CANCELLED.value


def test_customer_cannot_cancel_in_progress_or_already_cancelled(client, customer_headers, admin_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    for status in ("CONFIRMED", "IN_PROGRESS"):
        client.patch(f"{API}/admin/bookings/{booking['id']}/status", headers=admin_headers, json={"status": status})
    assert client.post(f"{API}/bookings/{booking['id']}/cancel", headers=customer_headers).status_code == 400

    other = create_booking(client, customer_headers, service.id, hour=14)
    client.post(f"{API}/bookings/{other['id']}/cancel", headers=customer_headers)
    assert client.post(f"{API}/bookings/{other['id']}/cancel", headers=customer_headers).status_code == 400


def test_blank_notes_stored_as_null(client, customer_headers, service):
    resp = client.post(
        f"{API}/bookings", headers=customer_headers,
        json={"service_id": service.id, "scheduled_at": future_slot(), "notes": "   "},
    )
    assert resp.json()["notes"] is None
