from __future__ import annotations

from tests.conftest import (
    CSRF_HEADERS,
    create_sample_product,
    register_and_login,
    seed_admin_and_login,
)


def test_customer_cannot_access_admin_endpoints(client):
    register_and_login(client, email="normal@example.com")

    assert client.get("/api/admin/dashboard").status_code == 403
    assert client.get("/api/admin/orders").status_code == 403
    assert client.get("/api/admin/customers").status_code == 403
    assert client.get("/api/admin/inventory").status_code == 403
    assert (
        client.put(
            "/api/admin/orders/SVC-NONE/status",
            json={"status": "Confirmed"},
            headers=CSRF_HEADERS,
        ).status_code
        == 403
    )


def test_admin_dashboard_order_status_and_stock_restore_on_cancel(app, client):
    product = create_sample_product(app, slug="admin-test-frame", price_inr=4200, stock_count=5)
    register_and_login(client, email="pat@example.com")

    order_res = client.post(
        "/api/orders",
        json={
            "items": [{"productId": product["id"], "quantity": 2}],
            "shippingAddress": {
                "houseFlat": "88 Terrace View",
                "streetArea": "FC Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411004",
            },
            "paymentMethod": "cod",
        },
        headers=CSRF_HEADERS,
    )
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    admin = seed_admin_and_login(app)
    dash = admin.get("/api/admin/dashboard")
    assert dash.status_code == 200
    assert dash.get_json()["metrics"]["totalOrders"] == 1
    assert dash.get_json()["metrics"]["totalCustomers"] == 1

    customers = admin.get("/api/admin/customers").get_json()["customers"]
    assert len(customers) == 1
    assert "passwordHash" not in customers[0]

    confirm = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Confirmed", "note": "Verified by staff"},
        headers=CSRF_HEADERS,
    )
    assert confirm.status_code == 200
    assert confirm.get_json()["order"]["status"] == "Confirmed"

    # Cancelling restores stock from 3 back to 5
    cancel = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled", "note": "Customer requested cancellation"},
        headers=CSRF_HEADERS,
    )
    assert cancel.status_code == 200
    inv = admin.get("/api/admin/inventory").get_json()["inventory"]
    assert inv[0]["stockCount"] == 5
