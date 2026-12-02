import pytest

from tests.conftest import make_service
from tests.helpers import API

NEW_SERVICE = {"name": "Garden Care", "description": "Lawn and hedges", "price": 25.5, "duration_minutes": 45}


@pytest.fixture
def catalog(db):
    make_service(db, "AC Repair", "35.00")
    make_service(db, "Plumbing", "40.00")
    make_service(db, "Home Cleaning", "49.99")
    make_service(db, "Old Service", "10.00", is_active=False)


def test_public_list_hides_inactive_services(client, catalog):
    resp = client.get(f"{API}/services")
    assert resp.status_code == 200
    names = [s["name"] for s in resp.json()["items"]]
    assert "Old Service" not in names
    assert resp.json()["total"] == 3


def test_customer_cannot_see_inactive_even_when_asking(client, catalog, customer_headers):
    resp = client.get(f"{API}/services", headers=customer_headers, params={"include_inactive": True})
    assert resp.json()["total"] == 3


def test_admin_can_include_inactive(client, catalog, admin_headers):
    resp = client.get(f"{API}/services", headers=admin_headers, params={"include_inactive": True})
    assert resp.json()["total"] == 4


def test_search_filter_sort_and_pagination(client, catalog):
    resp = client.get(f"{API}/services", params={"search": "repair"})
    assert [s["name"] for s in resp.json()["items"]] == ["AC Repair"]

    resp = client.get(f"{API}/services", params={"min_price": 36, "max_price": 50})
    assert {s["name"] for s in resp.json()["items"]} == {"Plumbing", "Home Cleaning"}

    resp = client.get(f"{API}/services", params={"sort_by": "price", "sort_order": "desc", "size": 2, "page": 1})
    body = resp.json()
    assert [s["price"] for s in body["items"]] == [49.99, 40.0]
    assert (body["total"], body["pages"], body["page"], body["size"]) == (3, 2, 1, 2)


@pytest.mark.parametrize("params", [{"min_price": 50, "max_price": 10}, {"size": 101}, {"page": 0}])
def test_invalid_list_params_return_422(client, params):
    assert client.get(f"{API}/services", params=params).status_code == 422


def test_get_service_detail_and_missing(client, service):
    assert client.get(f"{API}/services/{service.id}").json()["name"] == service.name
    assert client.get(f"{API}/services/9999").status_code == 404


def test_admin_creates_service(client, admin_headers):
    resp = client.post(f"{API}/services", headers=admin_headers, json=NEW_SERVICE)
    assert resp.status_code == 201
    assert resp.json()["price"] == 25.5
    assert resp.json()["is_active"] is True


def test_customer_cannot_create_service(client, customer_headers):
    assert client.post(f"{API}/services", headers=customer_headers, json=NEW_SERVICE).status_code == 403


def test_anonymous_cannot_create_service(client):
    assert client.post(f"{API}/services", json=NEW_SERVICE).status_code == 401


def test_duplicate_service_name_is_case_insensitive(client, admin_headers, service):
    resp = client.post(f"{API}/services", headers=admin_headers, json={**NEW_SERVICE, "name": service.name.upper()})
    assert resp.status_code == 409


@pytest.mark.parametrize("bad", [{"price": -1}, {"duration_minutes": 0}, {"name": " "}, {"price": 1.234}])
def test_invalid_service_data_returns_422(client, admin_headers, bad):
    assert client.post(f"{API}/services", headers=admin_headers, json={**NEW_SERVICE, **bad}).status_code == 422


def test_partial_update_changes_only_sent_fields(client, admin_headers, service):
    resp = client.patch(f"{API}/services/{service.id}", headers=admin_headers, json={"price": 75})
    assert resp.status_code == 200
    assert resp.json()["price"] == 75.0
    assert resp.json()["name"] == service.name


def test_update_cannot_set_required_field_to_null(client, admin_headers, service):
    resp = client.patch(f"{API}/services/{service.id}", headers=admin_headers, json={"name": None})
    assert resp.status_code == 422


def test_delete_is_soft_delete(client, admin_headers, service):
    assert client.delete(f"{API}/services/{service.id}", headers=admin_headers).status_code == 204
    assert client.get(f"{API}/services/{service.id}").status_code == 404
    admin_view = client.get(f"{API}/services/{service.id}", headers=admin_headers)
    assert admin_view.status_code == 200
    assert admin_view.json()["is_active"] is False


def test_admin_can_reactivate_service(client, admin_headers, db):
    inactive = make_service(db, "Paused", is_active=False)
    resp = client.patch(f"{API}/services/{inactive.id}", headers=admin_headers, json={"is_active": True})
    assert resp.json()["is_active"] is True
    assert client.get(f"{API}/services/{inactive.id}").status_code == 200
