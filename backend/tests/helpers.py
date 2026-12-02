from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

API = "/api/v1"


def future_slot(days: int = 3, hour: int = 10) -> str:
    when = (datetime.now(timezone.utc) + timedelta(days=days)).replace(hour=hour, minute=0, second=0, microsecond=0)
    return when.isoformat()


def create_booking(client: TestClient, headers: dict, service_id: int, days: int = 3, hour: int = 10) -> dict:
    resp = client.post(
        f"{API}/bookings",
        headers=headers,
        json={"service_id": service_id, "scheduled_at": future_slot(days, hour), "notes": "Test booking"},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()
