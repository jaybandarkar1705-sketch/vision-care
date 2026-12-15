from __future__ import annotations

from tests.conftest import CSRF_HEADERS, create_sample_product, register_and_login


def test_cart_calculations_and_negative_quantity_rejection(app, client):
    product = create_sample_product(
        app,
        slug="calc-frame",
        price_inr=3000,
        discount_price_inr=2500,
        stock_count=4,
    )
    register_and_login(client, email="cart@example.com")

    bad_qty = client.post(
        "/api/cart/items",
        json={"productId": product["id"], "quantity": -2},
        headers=CSRF_HEADERS,
    )
    assert bad_qty.status_code == 422

    over_stock = client.post(
        "/api/cart/items",
        json={"productId": product["id"], "quantity": 5},
        headers=CSRF_HEADERS,
    )
    assert over_stock.status_code == 409

    added = client.post(
        "/api/cart/items",
        json={"productId": product["id"], "variantName": "Deep Navy", "quantity": 1},
        headers=CSRF_HEADERS,
    )
    assert added.status_code == 201
    pricing = added.get_json()["cart"]["pricing"]
    assert pricing["subtotalInr"] == 2500
    assert pricing["shippingInr"] == 149
    assert pricing["finalTotalInr"] == 2649

    updated = client.put(
        f"/api/cart/items/{product['id']}",
        json={"quantity": 2, "variantName": "Deep Navy"},
        headers=CSRF_HEADERS,
    )
    assert updated.status_code == 200
    pricing_2 = updated.get_json()["cart"]["pricing"]
    assert pricing_2["subtotalInr"] == 5000
    assert pricing_2["shippingInr"] == 0
    assert pricing_2["finalTotalInr"] == 5000

    removed = client.delete(
        f"/api/cart/items/{product['id']}?variant=Deep%20Navy",
        headers=CSRF_HEADERS,
    )
    assert removed.status_code == 200
    assert removed.get_json()["cart"]["totalCount"] == 0


def test_order_creation_ignores_client_totals_updates_stock_and_isolates_ownership(app, client):
    product = create_sample_product(
        app,
        slug="order-frame",
        price_inr=4500,
        discount_price_inr=4000,
        stock_count=3,
    )
    register_and_login(client, email="buyer1@example.com")

    order_res = client.post(
        "/api/orders",
        json={
            "items": [{"productId": product["id"], "quantity": 2, "unitPriceInr": 1}],
            "shippingAddress": {
                "houseFlat": "402 Lotus Courtyard",
                "streetArea": "Bhandarkar Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411004",
            },
            "paymentMethod": "upi",
            "upiHandle": "buyer@upi",
            "couponCode": "VISION10",
            # Attempted tampering: must be ignored completely
            "totalAmountInr": 1,
        },
        headers={**CSRF_HEADERS, "Idempotency-Key": "order-idem-001"},
    )
    assert order_res.status_code == 201
    order = order_res.get_json()["order"]
    assert order["pricing"]["subtotalInr"] == 8000
    assert order["pricing"]["discountInr"] == 800
    assert order["pricing"]["finalTotalInr"] == 7200
    assert order["paymentStatus"] == "pending"

    # Duplicate submission with identical Idempotency-Key returns same order without double stock deduction
    replay_res = client.post(
        "/api/orders",
        json={
            "items": [{"productId": product["id"], "quantity": 2}],
            "shippingAddress": {
                "houseFlat": "402 Lotus Courtyard",
                "streetArea": "Bhandarkar Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411004",
            },
            "paymentMethod": "upi",
            "upiHandle": "buyer@upi",
        },
        headers={**CSRF_HEADERS, "Idempotency-Key": "order-idem-001"},
    )
    assert replay_res.status_code == 200
    assert replay_res.get_json()["duplicatePrevented"] is True

    # Remaining stock should be 3 - 2 = 1
    prod_after = client.get(f"/api/products/{product['id']}").get_json()["product"]
    assert prod_after["stockCount"] == 1

    # Ordering 2 more exceeds remaining stock
    fail_stock = client.post(
        "/api/orders",
        json={
            "items": [{"productId": product["id"], "quantity": 2}],
            "shippingAddress": {
                "houseFlat": "402 Lotus Courtyard",
                "streetArea": "Bhandarkar Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411004",
            },
            "paymentMethod": "cod",
        },
        headers=CSRF_HEADERS,
    )
    assert fail_stock.status_code == 409

    # Customer 2 cannot read Customer 1's order
    other = client.application.test_client()
    register_and_login(other, email="buyer2@example.com")
    assert other.get(f"/api/orders/{order['orderId']}").status_code == 404
