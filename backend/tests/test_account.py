from __future__ import annotations

from tests.conftest import CSRF_HEADERS, create_sample_product, register_and_login


def test_profile_update_cannot_escalate_role(client):
    register_and_login(client, email="cust@example.com")

    res = client.put(
        "/api/users/me",
        json={"fullName": "Updated Customer", "phone": "+91 98200 55443", "role": "admin"},
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 200
    user = res.get_json()["user"]
    assert user["fullName"] == "Updated Customer"
    assert user["role"] == "customer"


def test_address_crud_and_ownership_isolation(client):
    register_and_login(client, email="owner@example.com")

    created = client.post(
        "/api/addresses",
        json={
            "label": "Home",
            "recipientName": "Owner Name",
            "phone": "+91 98200 11223",
            "houseFlat": "101 Ivory Enclave",
            "streetArea": "Deccan Gymkhana",
            "city": "Pune",
            "state": "Maharashtra",
            "pincode": "411004",
            "isDefault": True,
        },
        headers=CSRF_HEADERS,
    )
    assert created.status_code == 201
    addr_id = created.get_json()["address"]["id"]

    # Another customer must not read, update, or delete owner's address
    other_client = client.application.test_client()
    register_and_login(other_client, email="stranger@example.com")

    assert other_client.get("/api/addresses").get_json()["addresses"] == []
    assert (
        other_client.put(
            f"/api/addresses/{addr_id}",
            json={"label": "Hacked"},
            headers=CSRF_HEADERS,
        ).status_code
        == 404
    )
    assert (
        other_client.delete(f"/api/addresses/{addr_id}", headers=CSRF_HEADERS).status_code == 404
    )

    updated = client.put(
        f"/api/addresses/{addr_id}",
        json={
            "label": "Studio",
            "recipientName": "Owner Name",
            "phone": "+91 98200 11223",
            "houseFlat": "204 Studio Loft",
            "streetArea": "MG Road",
            "city": "Pune",
            "state": "Maharashtra",
            "pincode": "411001",
            "isDefault": True,
        },
        headers=CSRF_HEADERS,
    )
    assert updated.status_code == 200
    assert updated.get_json()["address"]["label"] == "Studio"

    deleted = client.delete(f"/api/addresses/{addr_id}", headers=CSRF_HEADERS)
    assert deleted.status_code == 200
    assert client.get("/api/addresses").get_json()["addresses"] == []


def test_wishlist_add_get_and_remove(app, client):
    product = create_sample_product(app, slug="wishlist-frame")
    register_and_login(client, email="wish@example.com")

    add_res = client.post(f"/api/wishlist/{product['id']}", headers=CSRF_HEADERS)
    assert add_res.status_code == 200
    assert product["id"] in add_res.get_json()["wishlist"]["productIds"]

    get_res = client.get("/api/wishlist")
    assert get_res.status_code == 200
    assert len(get_res.get_json()["wishlist"]["products"]) == 1

    del_res = client.delete(f"/api/wishlist/{product['id']}", headers=CSRF_HEADERS)
    assert del_res.status_code == 200
    assert del_res.get_json()["wishlist"]["productIds"] == []
