"""The booking lifecycle rules, tested both directly and through the API."""
import pytest

from app.models import ALLOWED_TRANSITIONS, BookingStatus
from tests.helpers import API, create_booking

S = BookingStatus
# Written out from the assignment spec on purpose (not derived from the code under test).
VALID = {
    (S.PENDING, S.CONFIRMED), (S.PENDING, S.CANCELLED),
    (S.CONFIRMED, S.IN_PROGRESS), (S.CONFIRMED, S.CANCELLED),
    (S.IN_PROGRESS, S.COMPLETED),
}
ALL_PAIRS = {(src, dst) for src in S for dst in S if src != dst}

# Path from PENDING to each status, used to put a booking into a given state.
PATH_TO = {
    S.PENDING: [],
    S.CONFIRMED: [S.CONFIRMED],
    S.IN_PROGRESS: [S.CONFIRMED, S.IN_PROGRESS],
    S.COMPLETED: [S.CONFIRMED, S.IN_PROGRESS, S.COMPLETED],
    S.CANCELLED: [S.CANCELLED],
}


def test_transition_table_matches_requirements():
    assert {(src, dst) for src, targets in ALLOWED_TRANSITIONS.items() for dst in targets} == VALID
    assert ALLOWED_TRANSITIONS[S.COMPLETED] == ALLOWED_TRANSITIONS[S.CANCELLED] == frozenset()


def _set_status(client, headers, booking_id, status):
    return client.patch(f"{API}/admin/bookings/{booking_id}/status", headers=headers, json={"status": status.value})


@pytest.mark.parametrize(("src", "dst"), sorted(ALL_PAIRS), ids=lambda s: s.value)
def test_admin_status_change(client, customer_headers, admin_headers, service, src, dst):
    booking = create_booking(client, customer_headers, service.id)
    for step in PATH_TO[src]:
        assert _set_status(client, admin_headers, booking["id"], step).status_code == 200

    resp = _set_status(client, admin_headers, booking["id"], dst)

    if (src, dst) in VALID:
        assert resp.status_code == 200
        assert resp.json()["status"] == dst.value
    else:
        assert resp.status_code == 400
        assert resp.json()["error"]["details"]["allowed"] == sorted(d.value for (s, d) in VALID if s == src)
        current = client.get(f"{API}/admin/bookings/{booking['id']}", headers=admin_headers).json()
        assert current["status"] == src.value  # unchanged


def test_allowed_transitions_in_response_follow_lifecycle(client, customer_headers, admin_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    expected = {
        S.CONFIRMED: ["IN_PROGRESS", "CANCELLED"],
        S.IN_PROGRESS: ["COMPLETED"],
        S.COMPLETED: [],
    }
    for status, allowed in expected.items():
        resp = _set_status(client, admin_headers, booking["id"], status)
        assert resp.json()["allowed_transitions"] == allowed


def test_customer_cannot_change_status(client, customer_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    assert _set_status(client, customer_headers, booking["id"], S.CONFIRMED).status_code == 403


def test_unknown_status_value_rejected(client, customer_headers, admin_headers, service):
    booking = create_booking(client, customer_headers, service.id)
    resp = client.patch(
        f"{API}/admin/bookings/{booking['id']}/status", headers=admin_headers, json={"status": "DONE"}
    )
    assert resp.status_code == 422


def test_status_change_on_missing_booking_returns_404(client, admin_headers):
    assert _set_status(client, admin_headers, 9999, S.CONFIRMED).status_code == 404
