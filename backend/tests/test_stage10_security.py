from __future__ import annotations

import base64
import importlib.util
import threading
from datetime import timedelta
from unittest.mock import MagicMock, patch

import certifi
import pymongo.client_session_shared as client_session_shared
import pytest
from limits.errors import StorageError
from pymongo.client_session import ClientSession
from pymongo.errors import ConnectionFailure, OperationFailure, PyMongoError

from app import config as app_config
from app import create_app
from app.extensions import get_db, resolve_tls_ca_file
from app.services import admin_service, product_service
from app.utils.responses import utcnow
from tests.conftest import (
    CSRF_HEADERS,
    create_sample_product,
    register_and_login,
    seed_admin_and_login,
)

VALID_JPEG_B64 = base64.b64encode(b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01").decode("ascii")
VALID_PNG_B64 = base64.b64encode(b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR").decode("ascii")
VALID_WEBP_B64 = base64.b64encode(b"RIFF\x24\x00\x00\x00WEBPVP8 ").decode("ascii")
FAKE_HTML_B64 = base64.b64encode(b"<html><script>alert(1)</script></html>").decode("ascii")
SVG_B64 = base64.b64encode(b'<svg xmlns="http://www.w3.org/2000/svg"></svg>').decode("ascii")


def _place_test_order(client, items: list[dict], *, idem_key: str | None = None):
    headers = dict(CSRF_HEADERS)
    if idem_key:
        headers["Idempotency-Key"] = idem_key
    return client.post(
        "/api/orders",
        json={
            "items": items,
            "shippingAddress": {
                "houseFlat": "42 Oak Residency",
                "streetArea": "MG Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411001",
            },
            "paymentMethod": "cod",
        },
        headers=headers,
    )


# ---------------------------------------------------------------------------
# 1. Product Image URL Validation Tests
# ---------------------------------------------------------------------------


def test_product_image_validation_accepts_approved_schemes_and_raster_data(app):
    admin = seed_admin_and_login(app)
    res = admin.post(
        "/api/products",
        json={
            "name": "Validated Eyewear Set",
            "category": "eyeglasses",
            "priceInr": 4500,
            "stockCount": 10,
            "description": "Tests approved HTTPS, asset://, JPEG, PNG, and WebP data URLs.",
            "images": [
                "https://cdn.example.com/eyewear/frame-front.jpg",
                "asset://aurelia-matte-navy-optical/1",
                f"data:image/jpeg;base64,{VALID_JPEG_B64}",
                f"data:image/png;base64,{VALID_PNG_B64}",
                f"data:image/webp;base64,{VALID_WEBP_B64}",
            ],
            "variants": [{"name": "Deep Navy", "hex": "#101B2D"}],
        },
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 201
    prod = res.get_json()["product"]
    assert len(prod["images"]) == 5

    # HTTP is allowed strictly in explicit development mode only
    dev_app = create_app(
        app_config.TestConfig(FLASK_ENV="development", ALLOW_HTTP_IMAGE_URLS=True),
        db_override=app.extensions["mongo_db"],
    )
    dev_admin = dev_app.test_client()
    assert (
        dev_admin.post(
            "/api/auth/login",
            json={"email": "admin@sakharkar.test", "password": "Admin#Strong2026"},
            headers=CSRF_HEADERS,
        ).status_code
        == 200
    )
    http_ok = dev_admin.put(
        f"/api/products/{prod['id']}",
        json={"images": ["http://localhost:8080/local-preview.jpg"]},
        headers=CSRF_HEADERS,
    )
    assert http_ok.status_code == 200


@pytest.mark.parametrize(
    "bad_image",
    [
        "javascript:alert(document.cookie)",
        "vbscript:msgbox(1)",
        "file:///etc/passwd",
        "/relative/local-path.jpg",
        "//evil.example/protocol-relative.png",
        f"data:image/svg+xml;base64,{SVG_B64}",
        "data:image/svg+xml,<svg onload=alert(1)/>",
        f"data:image/jpeg;base64,{FAKE_HTML_B64}",
        "data:image/png;base64,not_valid_base64!!!",
        "https://user:pass@cdn.example.com/secret.jpg",
        "https://cdn.example.com/space in url.jpg",
        "asset://../secret/1",
        "https://cdn.example.com/<script>.jpg",
    ],
)
def test_product_image_validation_rejects_unsafe_or_malformed_urls(app, bad_image):
    admin = seed_admin_and_login(app)
    res = admin.post(
        "/api/products",
        json={
            "name": "Rejected Frame Image",
            "category": "sunglasses",
            "priceInr": 3900,
            "stockCount": 5,
            "description": "Must reject unsafe or malformed product image inputs.",
            "images": [bad_image],
            "variants": [{"name": "Charcoal", "hex": "#242B33"}],
        },
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 422
    assert "images" in res.get_json()["fieldErrors"]


def test_product_image_validation_rejects_http_in_non_dev_and_oversized_payloads(test_db):
    strict_app = create_app(
        app_config.TestConfig(
            FLASK_ENV="production",
            ALLOW_HTTP_IMAGE_URLS=True,  # Production must still force HTTP off
            MAX_IMAGE_DATA_URL_BYTES=24,
            MAX_PRODUCT_IMAGES=2,
        ),
        db_override=test_db,
    )
    admin = seed_admin_and_login(strict_app)

    http_denied = admin.post(
        "/api/products",
        json={
            "name": "HTTP Production Test",
            "category": "eyeglasses",
            "priceInr": 3200,
            "stockCount": 4,
            "description": "HTTP image URLs must be rejected outside development.",
            "images": ["http://example.com/frame.jpg"],
        },
        headers=CSRF_HEADERS,
    )
    assert http_denied.status_code == 422

    # Oversized data URL (> 24 decoded bytes)
    oversized_jpeg = base64.b64encode(b"\xff\xd8\xff" + b"A" * 40).decode("ascii")
    size_denied = admin.post(
        "/api/products",
        json={
            "name": "Oversized Data Image",
            "category": "eyeglasses",
            "priceInr": 3200,
            "stockCount": 4,
            "description": "Oversized raster data URL must be rejected cleanly.",
            "images": [f"data:image/jpeg;base64,{oversized_jpeg}"],
        },
        headers=CSRF_HEADERS,
    )
    assert size_denied.status_code == 422

    # Too many images (> MAX_PRODUCT_IMAGES=2)
    count_denied = admin.post(
        "/api/products",
        json={
            "name": "Too Many Images",
            "category": "eyeglasses",
            "priceInr": 3200,
            "stockCount": 4,
            "description": "Exceeding image count cap must be rejected cleanly.",
            "images": [
                "https://cdn.example.com/1.jpg",
                "https://cdn.example.com/2.jpg",
                "https://cdn.example.com/3.jpg",
            ],
        },
        headers=CSRF_HEADERS,
    )
    assert count_denied.status_code == 422


# ---------------------------------------------------------------------------
# 2. Order Status State Machine, Concurrency & Idempotency Tests
# ---------------------------------------------------------------------------


def test_order_state_machine_enforces_transitions_and_terminal_states(app, client):
    product = create_sample_product(app, slug="fsm-frame", price_inr=4000, stock_count=6)
    register_and_login(client, email="fsm-buyer@example.com")
    order_res = _place_test_order(
        client,
        [{"productId": product["id"], "quantity": 2}],
        idem_key="fsm-order-1",
    )
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    admin = seed_admin_and_login(app)

    # Pending -> Delivered directly is invalid (409)
    jump_invalid = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Delivered"},
        headers=CSRF_HEADERS,
    )
    assert jump_invalid.status_code == 409
    assert jump_invalid.get_json()["error"] == "INVALID_ORDER_STATUS_TRANSITION"

    # Normal cancel: Pending -> Cancelled restores stock once (4 -> 6)
    cancel_1 = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled", "note": "Normal cancellation"},
        headers={**CSRF_HEADERS, "Idempotency-Key": "cancel-op-1"},
    )
    assert cancel_1.status_code == 200
    assert cancel_1.get_json()["order"]["status"] == "Cancelled"
    assert cancel_1.get_json()["idempotentReplay"] is False
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6

    # Repeated cancellation does NOT restore stock again (remains 6)
    cancel_2 = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled"},
        headers=CSRF_HEADERS,
    )
    assert cancel_2.status_code == 200
    assert cancel_2.get_json()["idempotentReplay"] is True
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6

    # Same Idempotency-Key with conflicting status must return 409
    idem_conflict = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Confirmed"},
        headers={**CSRF_HEADERS, "Idempotency-Key": "cancel-op-1"},
    )
    assert idem_conflict.status_code == 409

    # Cancelled -> Confirmed must be rejected (409, stock remains 6)
    reactivate = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Confirmed"},
        headers=CSRF_HEADERS,
    )
    assert reactivate.status_code == 409
    assert reactivate.get_json()["error"] == "INVALID_ORDER_STATUS_TRANSITION"
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6

    # Lifecycle to Delivered, then Delivered -> Cancelled rejected (409)
    order_2_res = _place_test_order(
        client,
        [{"productId": product["id"], "quantity": 1}],
        idem_key="fsm-order-2",
    )
    assert order_2_res.status_code == 201
    order_2_id = order_2_res.get_json()["order"]["orderId"]

    for next_st in ("Confirmed", "Processing", "Shipped", "Delivered"):
        r = admin.put(
            f"/api/admin/orders/{order_2_id}/status",
            json={"status": next_st},
            headers=CSRF_HEADERS,
        )
        assert r.status_code == 200

    delivered_cancel = admin.put(
        f"/api/admin/orders/{order_2_id}/status",
        json={"status": "Cancelled"},
        headers=CSRF_HEADERS,
    )
    assert delivered_cancel.status_code == 409
    assert delivered_cancel.get_json()["error"] == "INVALID_ORDER_STATUS_TRANSITION"
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 5


def test_concurrent_order_cancellations_restore_stock_exactly_once(app, client):
    product = create_sample_product(app, slug="race-cancel-frame", price_inr=3600, stock_count=10)
    register_and_login(client, email="race-buyer@example.com")
    order_res = _place_test_order(client, [{"productId": product["id"], "quantity": 3}])
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]
    seed_admin_and_login(app)

    barrier = threading.Barrier(2)
    results: list[tuple[bool, object]] = []

    def worker(idx: int) -> None:
        with app.app_context():
            barrier.wait(timeout=5)
            try:
                order_out, replayed = admin_service.update_admin_order_status(
                    order_id,
                    {"status": "Cancelled", "note": f"Concurrent cancel {idx}"},
                )
                results.append((True, (order_out["status"], replayed)))
            except Exception as exc:
                results.append((False, exc))

    t1 = threading.Thread(target=worker, args=(1,))
    t2 = threading.Thread(target=worker, args=(2,))
    t1.start()
    t2.start()
    t1.join(timeout=5)
    t2.join(timeout=5)

    assert len(results) == 2
    assert all(ok for ok, _ in results), f"Unexpected worker failure: {results}"
    replayed_flags = [val[1] for _, val in results]
    assert sorted(replayed_flags) == [False, True]

    with app.app_context():
        prod = product_service.get_product_detail(product["id"])
        assert prod["stockCount"] == 10
        raw_order = get_db().orders.find_one({"order_id": order_id})
        assert raw_order is not None
        assert raw_order["stock_restored"] is True
        assert sum(1 for entry in raw_order["timeline"] if entry["status"] == "Cancelled") == 1


def test_concurrent_conflicting_order_updates_preserve_consistency(app, client):
    product = create_sample_product(app, slug="race-conflict-frame", price_inr=3600, stock_count=8)
    register_and_login(client, email="race-conflict@example.com")
    order_res = _place_test_order(client, [{"productId": product["id"], "quantity": 2}])
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    admin = seed_admin_and_login(app)
    assert (
        admin.put(
            f"/api/admin/orders/{order_id}/status",
            json={"status": "Confirmed"},
            headers=CSRF_HEADERS,
        ).status_code
        == 200
    )

    # Synchronize BOTH threads immediately after reading the Confirmed order snapshot
    # so both enter the atomic CAS race on identical pre-state.
    read_barrier = threading.Barrier(2)
    orig_find = admin_service._find_any_order

    def synchronized_read(identifier: str):
        doc = orig_find(identifier)
        read_barrier.wait(timeout=5)
        return doc

    outcomes: list[tuple[str, str]] = []
    lock = threading.Lock()

    def run_transition(target: str) -> None:
        with app.app_context():
            try:
                updated, _ = admin_service.update_admin_order_status(
                    order_id,
                    {"status": target, "note": f"Race to {target}"},
                )
                with lock:
                    outcomes.append(("ok", updated["status"]))
            except Exception as exc:
                with lock:
                    outcomes.append(("err", getattr(exc, "code", type(exc).__name__)))

    with patch.object(admin_service, "_find_any_order", side_effect=synchronized_read):
        t1 = threading.Thread(target=run_transition, args=("Cancelled",))
        t2 = threading.Thread(target=run_transition, args=("Processing",))
        t1.start()
        t2.start()
        t1.join(timeout=5)
        t2.join(timeout=5)

    assert len(outcomes) == 2
    assert sum(1 for tag, _ in outcomes if tag == "ok") == 1
    assert sum(1 for tag, _ in outcomes if tag == "err") == 1

    with app.app_context():
        prod = product_service.get_product_detail(product["id"])
        raw_order = get_db().orders.find_one({"order_id": order_id})
        assert raw_order is not None
        if raw_order["order_status"] == "Cancelled":
            assert prod["stockCount"] == 8
        else:
            assert raw_order["order_status"] == "Processing"
            assert prod["stockCount"] == 6


def test_concurrent_order_creation_prevents_overselling_and_negative_stock(app, client):
    product = create_sample_product(app, slug="last-two-frames", price_inr=4200, stock_count=2)
    buyers = []
    for idx in range(4):
        c = app.test_client()
        assert register_and_login(c, email=f"fast{idx}@example.com").status_code == 201
        buyers.append(c)

    barrier = threading.Barrier(4)
    statuses: list[int] = []
    lock = threading.Lock()

    def buy(c):
        barrier.wait(timeout=5)
        r = _place_test_order(c, [{"productId": product["id"], "quantity": 1}])
        with lock:
            statuses.append(r.status_code)

    threads = [threading.Thread(target=buy, args=(c,)) for c in buyers]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=5)

    assert statuses.count(201) == 2
    assert statuses.count(409) == 2

    final_prod = client.get(f"/api/products/{product['id']}").get_json()["product"]
    assert final_prod["stockCount"] == 0
    assert final_prod["inStock"] is False


def test_partial_cancellation_failure_rolls_back_stock_and_order_status(app, client):
    prod_a = create_sample_product(app, name="Frame A", slug="rollback-frame-a", stock_count=5)
    prod_b = create_sample_product(app, name="Frame B", slug="rollback-frame-b", stock_count=5)

    register_and_login(client, email="partial-buyer@example.com")
    order_res = _place_test_order(
        client,
        [
            {"productId": prod_a["id"], "quantity": 2},
            {"productId": prod_b["id"], "quantity": 1},
        ],
    )
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    admin = seed_admin_and_login(app)
    assert (
        admin.put(
            f"/api/admin/orders/{order_id}/status",
            json={"status": "Confirmed"},
            headers=CSRF_HEADERS,
        ).status_code
        == 200
    )

    with app.app_context():
        db = get_db()
        original_find_and_upd = db.products.find_one_and_update
        calls = {"count": 0}

        def failing_second_sku(filter_doc, update_doc, **kwargs):
            # Fail only on the 2nd product during restoration increment
            if "$addToSet" in update_doc:
                calls["count"] += 1
                if calls["count"] == 2:
                    raise PyMongoError("Simulated transient failure on second SKU restore")
            return original_find_and_upd(filter_doc, update_doc, **kwargs)

        with patch.object(db.products, "find_one_and_update", side_effect=failing_second_sku):
            fail_resp = admin.put(
                f"/api/admin/orders/{order_id}/status",
                json={"status": "Cancelled"},
                headers=CSRF_HEADERS,
            )
            assert fail_resp.status_code == 503

        # Compensation MUST have reverted Frame A stock back to 3 and order back to Confirmed
        assert product_service.get_product_detail(prod_a["id"])["stockCount"] == 3
        assert product_service.get_product_detail(prod_b["id"])["stockCount"] == 4
        reverted_order = db.orders.find_one({"order_id": order_id})
        assert reverted_order is not None
        assert reverted_order["order_status"] == "Confirmed"
        assert reverted_order["stock_restored"] is False
        assert not any(step["status"] == "Cancelled" for step in reverted_order["timeline"])

    # Retrying cancellation cleanly after outage clears restores both products accurately
    retry_ok = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled", "note": "Retry after recovery"},
        headers=CSRF_HEADERS,
    )
    assert retry_ok.status_code == 200
    assert retry_ok.get_json()["order"]["status"] == "Cancelled"
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 5
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 5


def test_transaction_path_used_when_replica_set_deployment_supports_it(app, client):
    product = create_sample_product(app, slug="tx-frame", stock_count=4)
    register_and_login(client, email="tx-buyer@example.com")
    order_res = _place_test_order(client, [{"productId": product["id"], "quantity": 1}])
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    mock_session = MagicMock()
    mock_session.__enter__.return_value = mock_session
    mock_session.start_transaction.return_value.__enter__.return_value = None
    mock_client = MagicMock()
    mock_client.topology_description.topology_type_name = "ReplicaSetWithPrimary"
    mock_client.start_session.return_value = mock_session

    with app.app_context():
        db = get_db()
        orig_order_find = db.orders.find_one_and_update
        orig_prod_find = db.products.find_one_and_update
        seen_sessions: list[object] = []

        def strip_session_order(*args, **kwargs):
            seen_sessions.append(kwargs.pop("session", None))
            return orig_order_find(*args, **kwargs)

        def strip_session_prod(*args, **kwargs):
            seen_sessions.append(kwargs.pop("session", None))
            return orig_prod_find(*args, **kwargs)

        app.extensions["mongo_client"] = mock_client
        try:
            with (
                patch.object(db.orders, "find_one_and_update", side_effect=strip_session_order),
                patch.object(db.products, "find_one_and_update", side_effect=strip_session_prod),
            ):
                updated, replayed = admin_service.update_admin_order_status(
                    order_id,
                    {"status": "Cancelled", "note": "ReplicaSet TX path"},
                )
        finally:
            app.extensions["mongo_client"] = None

    assert updated["status"] == "Cancelled"
    assert replayed is False
    assert mock_client.start_session.called
    assert mock_session.start_transaction.called
    assert len(seen_sessions) == 2
    assert all(s is mock_session for s in seen_sessions)


# ---------------------------------------------------------------------------
# 3. Authentication Rate Limiting & Proxy Security Tests
# ---------------------------------------------------------------------------


def test_auth_endpoints_enforce_configurable_rate_limits_and_ignore_spoofed_xff(test_db):
    limited_app = create_app(
        app_config.TestConfig(
            AUTH_LOGIN_LIMIT="2 per minute",
            AUTH_REGISTER_LIMIT="2 per minute",
            AUTH_FORGOT_PASSWORD_LIMIT="2 per minute",
            AUTH_RESET_PASSWORD_LIMIT="2 per minute",
            AUTH_REFRESH_LIMIT="2 per minute",
            TRUST_PROXY_COUNT=0,
        ),
        db_override=test_db,
    )
    client = limited_app.test_client()

    # Spoofed X-Forwarded-For headers must NOT bypass login rate limiting when TRUST_PROXY_COUNT=0
    for idx in range(2):
        r = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "WrongPassword#1"},
            headers={**CSRF_HEADERS, "X-Forwarded-For": f"203.0.113.{idx + 1}"},
        )
        assert r.status_code == 401

    login_429 = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "WrongPassword#1"},
        headers={**CSRF_HEADERS, "X-Forwarded-For": "198.51.100.99"},
    )
    assert login_429.status_code == 429
    assert login_429.get_json()["error"] == "RATE_LIMIT_EXCEEDED"
    assert "Retry-After" in login_429.headers

    # Register endpoint rate limited
    assert register_and_login(client, email="rl1@example.com").status_code == 201
    assert register_and_login(limited_app.test_client(), email="rl2@example.com").status_code == 201
    reg_429 = register_and_login(limited_app.test_client(), email="rl3@example.com")
    assert reg_429.status_code == 429

    # Forgot password rate limited identically without revealing email existence
    f1 = client.post(
        "/api/auth/forgot-password",
        json={"email": "rl1@example.com"},
        headers=CSRF_HEADERS,
    )
    f2 = client.post(
        "/api/auth/forgot-password",
        json={"email": "missing@example.com"},
        headers=CSRF_HEADERS,
    )
    assert f1.status_code == 200 and f2.status_code == 200
    assert f1.get_json()["message"] == f2.get_json()["message"]
    assert (
        client.post(
            "/api/auth/forgot-password",
            json={"email": "missing@example.com"},
            headers=CSRF_HEADERS,
        ).status_code
        == 429
    )

    # Reset password & Refresh endpoints rate limited
    for _ in range(2):
        assert (
            client.post(
                "/api/auth/reset-password",
                json={"token": "invalid", "password": "Strong@Password1", "confirmPassword": "Strong@Password1"},
                headers=CSRF_HEADERS,
            ).status_code
            == 400
        )
    assert (
        client.post(
            "/api/auth/reset-password",
            json={"token": "invalid", "password": "Strong@Password1", "confirmPassword": "Strong@Password1"},
            headers=CSRF_HEADERS,
        ).status_code
        == 429
    )

    stateless = limited_app.test_client(use_cookies=False)
    for _ in range(2):
        assert stateless.post("/api/auth/refresh", headers=CSRF_HEADERS).status_code == 401
    assert stateless.post("/api/auth/refresh", headers=CSRF_HEADERS).status_code == 429


def test_trusted_proxy_hops_isolate_client_ips_while_blocking_prepended_spoofs(test_db):
    proxied_app = create_app(
        app_config.TestConfig(
            AUTH_LOGIN_LIMIT="2 per minute",
            TRUST_PROXY_COUNT=1,
        ),
        db_override=test_db,
    )
    c = proxied_app.test_client()

    # Spoofed left-most IPs cannot bypass the right-most proxy-verified client IP (198.51.100.10)
    assert (
        c.post(
            "/api/auth/login",
            json={"email": "u@example.com", "password": "BadPassword#1"},
            headers={**CSRF_HEADERS, "X-Forwarded-For": "1.1.1.1, 198.51.100.10"},
        ).status_code
        == 401
    )
    assert (
        c.post(
            "/api/auth/login",
            json={"email": "u@example.com", "password": "BadPassword#1"},
            headers={**CSRF_HEADERS, "X-Forwarded-For": "2.2.2.2, 198.51.100.10"},
        ).status_code
        == 401
    )
    assert (
        c.post(
            "/api/auth/login",
            json={"email": "u@example.com", "password": "BadPassword#1"},
            headers={**CSRF_HEADERS, "X-Forwarded-For": "3.3.3.3, 198.51.100.10"},
        ).status_code
        == 429
    )

    # Distinct proxy-verified client IP gets its own clean limit bucket
    assert (
        c.post(
            "/api/auth/login",
            json={"email": "u@example.com", "password": "BadPassword#1"},
            headers={**CSRF_HEADERS, "X-Forwarded-For": "198.51.100.11"},
        ).status_code
        == 401
    )


def test_production_config_rejects_in_memory_ratelimit_storage():
    bad_prod = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="s" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb+srv://user:pass@cluster0.example.mongodb.net/db",
        RATELIMIT_ENABLED=True,
        RATELIMIT_STORAGE_URI="memory://",
    )
    with pytest.raises(RuntimeError, match="RATELIMIT_STORAGE_URI"):
        app_config.validate_runtime_config(bad_prod)

    valid_prod = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="s" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb+srv://user:pass@cluster0.example.mongodb.net/db",
        RATELIMIT_ENABLED=True,
        RATELIMIT_STORAGE_URI="redis://localhost:6379/0",
    )
    app_config.validate_runtime_config(valid_prod)


# ---------------------------------------------------------------------------
# 4. TLS Certificate Bundle (certifi) Configuration Tests
# ---------------------------------------------------------------------------


def test_tls_ca_bundle_resolves_certifi_for_atlas_and_rejects_missing_override():
    assert resolve_tls_ca_file("mongodb+srv://user:pass@cluster0.example.mongodb.net/") == certifi.where()
    assert resolve_tls_ca_file("mongodb://localhost:27017/?tls=true") == certifi.where()
    assert resolve_tls_ca_file("mongodb://127.0.0.1:27017") is None

    with pytest.raises(RuntimeError, match="MONGODB_TLS_CA_FILE"):
        resolve_tls_ca_file(
            "mongodb+srv://user:pass@cluster0.example.mongodb.net/",
            configured_ca_file="Z:/definitely/missing/ca.pem",
        )


# ---------------------------------------------------------------------------
# 5. Stage 10.1 Remediation: Multi-Variant, TX Retry, CAS Recovery, Checkout & Redis Tests
# ---------------------------------------------------------------------------


class _SimulatedClientSession(ClientSession):
    """
    Real `ClientSession` subclass exercising PyMongo's native `ClientSession.with_transaction()`
    state machine (start/commit/abort, TransientTransactionError, UnknownTransactionCommitResult)
    over an in-memory `mongomock` database with collection snapshots on abort.
    """

    def __init__(
        self,
        db,
        *,
        commit_failures: list[Exception] | None = None,
        always_commit_error: Exception | None = None,
    ):
        self._server_session = None
        self._client = None
        self._db = db
        self._in_tx = False
        self._snapshots: dict[str, list[dict]] = {}
        self._commit_failures = list(commit_failures or [])
        self._always_commit_error = always_commit_error
        self.start_calls = 0
        self.commit_calls = 0
        self.abort_calls = 0

    @property
    def in_transaction(self) -> bool:
        return self._in_tx

    def start_transaction(self, *args, **kwargs):
        self.start_calls += 1
        self._in_tx = True
        self._snapshots = {
            name: [dict(doc) for doc in self._db[name].find({})]
            for name in ("orders", "products", "carts")
        }

        class _NoopCtx:
            def __enter__(self_inner):
                return self_inner

            def __exit__(self_inner, exc_type, exc_val, exc_tb):
                return None

        return _NoopCtx()

    def commit_transaction(self) -> None:
        self.commit_calls += 1
        if self._commit_failures:
            exc = self._commit_failures.pop(0)
            raise exc
        if self._always_commit_error is not None:
            raise self._always_commit_error
        self._in_tx = False

    def abort_transaction(self) -> None:
        self.abort_calls += 1
        if self._in_tx:
            for name, docs in self._snapshots.items():
                self._db[name].delete_many({})
                if docs:
                    self._db[name].insert_many(docs)
        self._in_tx = False


def _patch_mongomock_sessions(db, *, skip_order_find_and_update: bool = False):
    """Wrap mongomock collection CRUD methods cleanly so `session=` kwargs strip to mongomock."""
    patches = []
    for col in (db.orders, db.products, db.carts):
        for method_name in ("find_one", "find_one_and_update", "update_one", "insert_one"):
            if skip_order_find_and_update and col is db.orders and method_name == "find_one_and_update":
                continue
            orig = getattr(col, method_name)

            def _make_wrapper(fn):
                def _wrapped(*args, **kwargs):
                    kwargs.pop("session", None)
                    return fn(*args, **kwargs)

                return _wrapped

            p = patch.object(col, method_name, side_effect=_make_wrapper(orig))
            patches.append(p)
    return patches


def test_multi_variant_same_product_cancellation_restores_all_units_once(app, client):
    with app.app_context():
        product = product_service.create_product(
            {
                "name": "Dual Variant Classic",
                "slug": "dual-variant-classic",
                "category": "eyeglasses",
                "priceInr": 4200,
                "stockCount": 5,
                "description": "Frame with multiple variants in one order.",
                "images": ["https://cdn.example.com/dual.jpg"],
                "variants": [
                    {"name": "Deep Navy", "hex": "#101B2D"},
                    {"name": "Muted Gold", "hex": "#C6A46A"},
                ],
            }
        )

    register_and_login(client, email="multivar@example.com")
    order_res = _place_test_order(
        client,
        [
            {"productId": product["id"], "variantName": "Deep Navy", "quantity": 2},
            {"productId": product["id"], "variantName": "Muted Gold", "quantity": 1},
        ],
        idem_key="multivar-ord-1",
    )
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 2

    admin = seed_admin_and_login(app)
    cancel_1 = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled", "note": "Cancel dual-variant order"},
        headers={**CSRF_HEADERS, "Idempotency-Key": "mv-cancel-1"},
    )
    assert cancel_1.status_code == 200
    assert cancel_1.get_json()["order"]["status"] == "Cancelled"
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 5

    # Idempotent replay (both repeated cancel and Idempotency-Key) keeps stock at 5
    cancel_2 = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled"},
        headers={**CSRF_HEADERS, "Idempotency-Key": "mv-cancel-1"},
    )
    assert cancel_2.status_code == 200
    assert cancel_2.get_json()["idempotentReplay"] is True
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 5


def test_transaction_retries_transient_write_conflict_and_preserves_idempotency(app, client):
    with app.app_context():
        product = product_service.create_product(
            {
                "name": "TX Retry Optical",
                "slug": "tx-retry-optical",
                "category": "eyeglasses",
                "priceInr": 4500,
                "stockCount": 6,
                "description": "Tests PyMongo with_transaction retry on WriteConflict.",
                "images": ["https://cdn.example.com/tx-retry.jpg"],
                "variants": [
                    {"name": "Deep Navy", "hex": "#101B2D"},
                    {"name": "Muted Gold", "hex": "#C6A46A"},
                ],
            }
        )

    register_and_login(client, email="txretry@example.com")
    order_res = _place_test_order(
        client,
        [
            {"productId": product["id"], "variantName": "Deep Navy", "quantity": 2},
            {"productId": product["id"], "variantName": "Muted Gold", "quantity": 1},
        ],
    )
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 3

    admin = seed_admin_and_login(app)
    with app.app_context():
        db = get_db()
        tx_session = _SimulatedClientSession(db)
        mock_client = MagicMock()
        mock_client.topology_description.topology_type_name = "ReplicaSetWithPrimary"
        mock_client.start_session.return_value = tx_session

        orig_order_find = db.orders.find_one_and_update
        wc_calls = {"count": 0}

        def conflict_once_then_succeed(*args, **kwargs):
            kwargs.pop("session", None)
            wc_calls["count"] += 1
            if wc_calls["count"] == 1:
                raise OperationFailure(
                    "WriteConflict",
                    code=112,
                    details={"code": 112, "errorLabels": ["TransientTransactionError"]},
                )
            return orig_order_find(*args, **kwargs)

        other_patches = _patch_mongomock_sessions(db, skip_order_find_and_update=True)
        app.extensions["mongo_client"] = mock_client
        try:
            for p in other_patches:
                p.start()
            with patch.object(db.orders, "find_one_and_update", side_effect=conflict_once_then_succeed):
                resp = admin.put(
                    f"/api/admin/orders/{order_id}/status",
                    json={"status": "Cancelled", "note": "Retry TX conflict"},
                    headers={**CSRF_HEADERS, "Idempotency-Key": "tx-wc-1"},
                )
        finally:
            for p in other_patches:
                p.stop()
            app.extensions["mongo_client"] = None

    assert resp.status_code == 200
    assert resp.get_json()["order"]["status"] == "Cancelled"
    assert resp.get_json()["idempotentReplay"] is False
    assert tx_session.start_calls == 2
    assert tx_session.abort_calls == 1
    assert tx_session.commit_calls == 1
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6

    # Replaying after TX recovery stays idempotent with zero double-restore
    replay = admin.put(
        f"/api/admin/orders/{order_id}/status",
        json={"status": "Cancelled"},
        headers={**CSRF_HEADERS, "Idempotency-Key": "tx-wc-1"},
    )
    assert replay.status_code == 200
    assert replay.get_json()["idempotentReplay"] is True
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6


def test_transaction_write_conflict_retry_exhaustion_returns_409_without_partial_restore(app, client):
    product = create_sample_product(app, slug="tx-exhaust-frame", stock_count=5)
    register_and_login(client, email="txexhaust@example.com")
    order_res = _place_test_order(client, [{"productId": product["id"], "quantity": 2}])
    assert order_res.status_code == 201
    order_id = order_res.get_json()["order"]["orderId"]

    admin = seed_admin_and_login(app)
    with app.app_context():
        db = get_db()
        tx_session = _SimulatedClientSession(db)
        mock_client = MagicMock()
        mock_client.topology_description.topology_type_name = "ReplicaSetWithPrimary"
        mock_client.start_session.return_value = tx_session

        def always_write_conflict(*args, **kwargs):
            kwargs.pop("session", None)
            raise OperationFailure(
                "WriteConflict",
                code=112,
                details={"code": 112, "errorLabels": ["TransientTransactionError"]},
            )

        other_patches = _patch_mongomock_sessions(db, skip_order_find_and_update=True)
        app.extensions["mongo_client"] = mock_client
        try:
            for p in other_patches:
                p.start()
            with patch.object(db.orders, "find_one_and_update", side_effect=always_write_conflict):
                resp = admin.put(
                    f"/api/admin/orders/{order_id}/status",
                    json={"status": "Cancelled"},
                    headers=CSRF_HEADERS,
                )
        finally:
            for p in other_patches:
                p.stop()
            app.extensions["mongo_client"] = None

    assert resp.status_code == 409
    assert resp.get_json()["error"] == "CONCURRENT_TRANSACTION_CONFLICT"
    assert tx_session.start_calls == 5
    assert tx_session.abort_calls == 5
    assert tx_session.commit_calls == 0
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 3


def test_transaction_unknown_commit_result_retries_commit_only_and_exhaustion_returns_503(
    app, client, monkeypatch
):
    product = create_sample_product(app, slug="tx-unknown-commit-frame", stock_count=7)
    register_and_login(client, email="txcommit@example.com")
    order_1_res = _place_test_order(client, [{"productId": product["id"], "quantity": 2}])
    order_2_res = _place_test_order(client, [{"productId": product["id"], "quantity": 1}])
    order_1_id = order_1_res.get_json()["order"]["orderId"]
    order_2_id = order_2_res.get_json()["order"]["orderId"]
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 4

    admin = seed_admin_and_login(app)
    with app.app_context():
        db = get_db()
        unknown_commit_err = ConnectionFailure("Transient socket drop during commit")
        unknown_commit_err._add_error_label("UnknownTransactionCommitResult")

        tx_session = _SimulatedClientSession(db, commit_failures=[unknown_commit_err])
        mock_client = MagicMock()
        mock_client.topology_description.topology_type_name = "ReplicaSetWithPrimary"
        mock_client.start_session.return_value = tx_session

        patches = _patch_mongomock_sessions(db)
        app.extensions["mongo_client"] = mock_client
        try:
            for p in patches:
                p.start()
            resp = admin.put(
                f"/api/admin/orders/{order_1_id}/status",
                json={"status": "Cancelled"},
                headers=CSRF_HEADERS,
            )
        finally:
            for p in patches:
                p.stop()
            app.extensions["mongo_client"] = None

    # Commit retried ONCE without re-running callback -> stock restored cleanly from 4 -> 6
    assert resp.status_code == 200
    assert resp.get_json()["order"]["status"] == "Cancelled"
    assert tx_session.start_calls == 1
    assert tx_session.commit_calls == 2
    assert client.get(f"/api/products/{product['id']}").get_json()["product"]["stockCount"] == 6

    # Persistent UnknownTransactionCommitResult exhausts and returns 503 cleanly
    monkeypatch.setattr(client_session_shared, "_WITH_TRANSACTION_RETRY_TIME_LIMIT", 0.02)
    with app.app_context():
        db = get_db()
        persistent_err = ConnectionFailure("Permanent network partition at commit")
        persistent_err._add_error_label("UnknownTransactionCommitResult")
        exhaust_session = _SimulatedClientSession(db, always_commit_error=persistent_err)
        mock_client_2 = MagicMock()
        mock_client_2.topology_description.topology_type_name = "ReplicaSetWithPrimary"
        mock_client_2.start_session.return_value = exhaust_session

        patches_2 = _patch_mongomock_sessions(db)
        app.extensions["mongo_client"] = mock_client_2
        try:
            for p in patches_2:
                p.start()
            exhaust_resp = admin.put(
                f"/api/admin/orders/{order_2_id}/status",
                json={"status": "Confirmed"},
                headers=CSRF_HEADERS,
            )
        finally:
            for p in patches_2:
                p.stop()
            app.extensions["mongo_client"] = None

    assert exhaust_resp.status_code == 503
    assert exhaust_resp.get_json()["error"] == "DATABASE_UNAVAILABLE"


def test_cas_slow_rollback_does_not_return_false_200_cancelled_to_concurrent_worker(app, client):
    prod_a = create_sample_product(app, slug="cas-torn-a", stock_count=5)
    prod_b = create_sample_product(app, slug="cas-torn-b", stock_count=5)
    register_and_login(client, email="castorn@example.com")
    order_res = _place_test_order(
        client,
        [{"productId": prod_a["id"], "quantity": 2}, {"productId": prod_b["id"], "quantity": 1}],
    )
    order_id = order_res.get_json()["order"]["orderId"]
    admin = seed_admin_and_login(app)
    assert (
        admin.put(
            f"/api/admin/orders/{order_id}/status",
            json={"status": "Confirmed"},
            headers=CSRF_HEADERS,
        ).status_code
        == 200
    )

    entered_restore = threading.Event()
    worker_outcomes: dict[str, tuple] = {}

    with app.app_context():
        db = get_db()
        orig_find_upd = db.products.find_one_and_update
        calls = {"n": 0}

        def slow_failing_restore(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc:
                calls["n"] += 1
                if calls["n"] == 1:
                    entered_restore.set()
                    threading.Event().wait(0.6)  # Exceeds MAX_RESTORING_POLL_STEPS * 10ms = 400ms
                else:
                    raise PyMongoError("Simulated failure after slow restore step")
            return orig_find_upd(filter_doc, update_doc, **kwargs)

        def w1():
            with app.app_context():
                try:
                    admin_service.update_admin_order_status(order_id, {"status": "Cancelled"})
                    worker_outcomes["w1"] = ("ok",)
                except Exception as exc:
                    worker_outcomes["w1"] = ("err", type(exc).__name__)

        def w2():
            entered_restore.wait(timeout=2)
            with app.app_context():
                try:
                    order_out, replayed = admin_service.update_admin_order_status(
                        order_id, {"status": "Cancelled"}
                    )
                    worker_outcomes["w2"] = ("ok", order_out["status"], replayed)
                except Exception as exc:
                    worker_outcomes["w2"] = ("err", getattr(exc, "status_code", 500), getattr(exc, "code", ""))

        with patch.object(db.products, "find_one_and_update", side_effect=slow_failing_restore):
            t1 = threading.Thread(target=w1)
            t2 = threading.Thread(target=w2)
            t1.start()
            t2.start()
            t1.join(timeout=5)
            t2.join(timeout=5)

        final_order = db.orders.find_one({"order_id": order_id})

    assert worker_outcomes["w1"] == ("err", "PyMongoError")
    # Worker 2 MUST NOT return 200 Cancelled when cancellation actually failed and rolled back!
    assert worker_outcomes["w2"] == ("err", 409, "CONCURRENT_ORDER_MODIFICATION")
    assert final_order is not None
    assert final_order["order_status"] == "Confirmed"
    assert final_order["stock_restored"] is False
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 3
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 4


def test_cas_crash_recovery_completes_stuck_restoring_order_without_double_restoring(app, client):
    prod_a = create_sample_product(app, slug="crash-a", stock_count=5)
    prod_b = create_sample_product(app, slug="crash-b", stock_count=5)
    register_and_login(client, email="crash@example.com")
    order_res = _place_test_order(
        client,
        [{"productId": prod_a["id"], "quantity": 2}, {"productId": prod_b["id"], "quantity": 1}],
    )
    order_id = order_res.get_json()["order"]["orderId"]
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 3
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 4

    # Simulate worker crash halfway through CAS restoration: SKU A already restored & tagged,
    # SKU B never restored, lease expired.
    crash_tx_id = "tr-crashed-worker"
    expired_time = utcnow() - timedelta(seconds=120)
    with app.app_context():
        db = get_db()
        db.products.update_one(
            {"_id": product_service.find_product_doc(prod_a["id"])["_id"]},
            {"$inc": {"stock_count": 2, "version": 1}, "$addToSet": {"applied_stock_transitions": crash_tx_id}},
        )
        db.orders.update_one(
            {"order_id": order_id},
            {
                "$set": {
                    "order_status": "Cancelled",
                    "stock_restored": True,
                    "stock_restoration_state": "restoring",
                    "stock_restored_transition_id": crash_tx_id,
                    "stock_restoration_lease_expires_at": expired_time,
                }
            },
        )

    admin = seed_admin_and_login(app)
    barrier = threading.Barrier(2)
    responses: list[tuple[int, dict]] = []
    lock = threading.Lock()

    def retry_cancel():
        c = app.test_client()
        c.post(
            "/api/auth/login",
            json={"email": "admin@sakharkar.test", "password": "Admin#Strong2026"},
            headers=CSRF_HEADERS,
        )
        barrier.wait(timeout=5)
        r = c.put(
            f"/api/admin/orders/{order_id}/status",
            json={"status": "Cancelled"},
            headers=CSRF_HEADERS,
        )
        with lock:
            responses.append((r.status_code, r.get_json()))

    t1 = threading.Thread(target=retry_cancel)
    t2 = threading.Thread(target=retry_cancel)
    t1.start()
    t2.start()
    t1.join(timeout=5)
    t2.join(timeout=5)

    assert all(code == 200 and body["order"]["status"] == "Cancelled" for code, body in responses)
    # SKU A was NOT double-restored (stays 5, not 7); SKU B was recovered cleanly (4 -> 5)
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 5
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 5

    with app.app_context():
        raw_order = get_db().orders.find_one({"order_id": order_id})
        assert raw_order is not None
        assert raw_order["stock_restoration_state"] == "completed"
        assert "stock_restoration_lease_expires_at" not in raw_order
        assert admin.get("/api/admin/orders").status_code == 200


def test_checkout_coupon_and_multi_variant_shortage_do_not_mutate_stock(app, client):
    with app.app_context():
        p = product_service.create_product(
            {
                "name": "Dual Limit Frame",
                "slug": "dual-limit-frame",
                "category": "eyeglasses",
                "priceInr": 4000,
                "stockCount": 2,
                "description": "Tests multi-variant aggregated stock bounds on checkout.",
                "images": ["https://cdn.example.com/dual-limit.jpg"],
                "variants": [
                    {"name": "Navy", "hex": "#101B2D"},
                    {"name": "Gold", "hex": "#C6A46A"},
                ],
            }
        )

    register_and_login(client, email="checkoutguard@example.com")
    # Invalid coupon fails BEFORE deducting inventory
    bad_coupon = client.post(
        "/api/orders",
        json={
            "items": [{"productId": p["id"], "variantName": "Navy", "quantity": 2}],
            "shippingAddress": {
                "houseFlat": "10",
                "streetArea": "MG Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411001",
            },
            "paymentMethod": "cod",
            "couponCode": "BOGUS99",
        },
        headers=CSRF_HEADERS,
    )
    assert bad_coupon.status_code == 422
    prod_after_coupon = client.get(f"/api/products/{p['id']}").get_json()["product"]
    assert prod_after_coupon["stockCount"] == 2
    assert prod_after_coupon["version"] == 1

    # Aggregated variant request exceeding stock (2 + 1 = 3 > 2) fails with zero partial deduction
    over_res = _place_test_order(
        client,
        [
            {"productId": p["id"], "variantName": "Navy", "quantity": 2},
            {"productId": p["id"], "variantName": "Gold", "quantity": 1},
        ],
    )
    assert over_res.status_code == 409
    assert over_res.get_json()["error"] == "INSUFFICIENT_STOCK"
    prod_after_over = client.get(f"/api/products/{p['id']}").get_json()["product"]
    assert prod_after_over["stockCount"] == 2
    assert prod_after_over["inStock"] is True


def test_admin_inventory_concurrent_update_detects_checkout_and_preserves_updates(app, client):
    p = create_sample_product(app, slug="inv-cas-frame", price_inr=3800, stock_count=10)
    assert p["version"] == 1

    register_and_login(client, email="invbuyer@example.com")
    admin = seed_admin_and_login(app)

    # Customer buys 2 units while admin holds stale stockCount=10, version=1
    buy_res = _place_test_order(client, [{"productId": p["id"], "quantity": 2}])
    assert buy_res.status_code == 201
    live_after_order = client.get(f"/api/products/{p['id']}").get_json()["product"]
    assert live_after_order["stockCount"] == 8
    assert live_after_order["version"] == 2

    stale_update = admin.put(
        f"/api/products/{p['id']}",
        json={
            "stockCount": 25,
            "inStock": True,
            "expectedStockCount": 10,
            "expectedVersion": 1,
        },
        headers=CSRF_HEADERS,
    )
    assert stale_update.status_code == 409
    assert stale_update.get_json()["error"] == "CONCURRENT_STOCK_MODIFICATION"
    assert client.get(f"/api/products/{p['id']}").get_json()["product"]["stockCount"] == 8

    # Concurrent checkout (-2) and atomic admin restock (+5) -> final stock MUST equal 8 - 2 + 5 = 11
    barrier = threading.Barrier(2)
    results: dict[str, int] = {}

    def buyer_thread():
        c = app.test_client()
        c.post(
            "/api/auth/login",
            json={"email": "invbuyer@example.com", "password": "Vision@2026!"},
            headers=CSRF_HEADERS,
        )
        barrier.wait(timeout=5)
        r = _place_test_order(c, [{"productId": p["id"], "quantity": 2}])
        results["checkout"] = r.status_code

    def restock_thread():
        a = app.test_client()
        a.post(
            "/api/auth/login",
            json={"email": "admin@sakharkar.test", "password": "Admin#Strong2026"},
            headers=CSRF_HEADERS,
        )
        barrier.wait(timeout=5)
        r = a.put(
            f"/api/products/{p['id']}",
            json={"stockDelta": 5},
            headers=CSRF_HEADERS,
        )
        results["restock"] = r.status_code

    tb = threading.Thread(target=buyer_thread)
    tr = threading.Thread(target=restock_thread)
    tb.start()
    tr.start()
    tb.join(timeout=5)
    tr.join(timeout=5)

    assert results["checkout"] == 201
    assert results["restock"] == 200
    assert client.get(f"/api/products/{p['id']}").get_json()["product"]["stockCount"] == 11

    bad_delta = admin.put(
        f"/api/products/{p['id']}",
        json={"stockDelta": -99},
        headers=CSRF_HEADERS,
    )
    assert bad_delta.status_code == 409
    assert bad_delta.get_json()["error"] == "INSUFFICIENT_STOCK"


@pytest.mark.parametrize(
    "bad_uri",
    [
        "memory://",
        "",
        "not-a-valid-uri",
        "http://redis.internal:6379/0",
        "redis://",
        "redis+unix://",
    ],
)
def test_production_ratelimit_validation_rejects_invalid_and_empty_uris(bad_uri):
    cfg = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="s" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb+srv://user:pass@cluster0.example.mongodb.net/db",
        RATELIMIT_ENABLED=True,
        RATELIMIT_STORAGE_URI=bad_uri,
    )
    with pytest.raises(RuntimeError):
        app_config.validate_runtime_config(cfg)


def test_production_startup_fails_fast_when_redis_dependency_missing(test_db):
    prod_cfg = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="s" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb://127.0.0.1:27017/dummy",
        RATELIMIT_ENABLED=True,
        RATELIMIT_STORAGE_URI="redis://127.0.0.1:6379/0",
    )
    orig_find_spec = importlib.util.find_spec

    def missing_redis_spec(name: str, *args, **kwargs):
        if name == "redis":
            return None
        return orig_find_spec(name, *args, **kwargs)

    with patch("app.load_dotenv"), patch("app.importlib.util.find_spec", side_effect=missing_redis_spec):
        with pytest.raises(RuntimeError, match="redis"):
            create_app(prod_cfg, db_override=test_db)


def test_production_startup_redis_limiter_and_fail_closed_when_unavailable(test_db):
    prod_cfg = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="s" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb://127.0.0.1:27017/dummy",
        RATELIMIT_ENABLED=True,
        RATELIMIT_STORAGE_URI="redis://127.0.0.1:6379/0",
        RATELIMIT_REDIS_SOCKET_TIMEOUT=0.25,
    )
    with patch("app.load_dotenv"):
        prod_app = create_app(prod_cfg, db_override=test_db)

    limiter = prod_app.extensions["limiter"]
    assert type(limiter._storage).__name__ == "RedisStorage"
    assert limiter._swallow_errors is False
    assert limiter._in_memory_fallback_enabled is False
    assert limiter._storage_options == {"socket_connect_timeout": 0.25, "socket_timeout": 0.25}

    # Simulated Redis unavailability MUST fail closed with 503 RATE_LIMITER_UNAVAILABLE (no silent in-memory fallback)
    client = prod_app.test_client()
    with patch.object(limiter._storage, "incr", side_effect=StorageError("Redis connection refused")):
        down_resp = client.post(
            "/api/auth/login",
            json={"email": "nobody@example.test", "password": "WrongPassword#1"},
            headers=CSRF_HEADERS,
        )
    assert down_resp.status_code == 503
    assert down_resp.get_json()["error"] == "RATE_LIMITER_UNAVAILABLE"


def test_stale_worker_resumption_after_recovery_completes_is_fenced(app, client):
    prod_a = create_sample_product(app, slug="stale-done-a", stock_count=5)
    prod_b = create_sample_product(app, slug="stale-done-b", stock_count=5)
    register_and_login(client, email="staledone@example.com")
    ord_in_flight = _place_test_order(
        client,
        [{"productId": prod_a["id"], "quantity": 2}, {"productId": prod_b["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]
    ord_precheck = _place_test_order(
        client,
        [{"productId": prod_a["id"], "quantity": 1}, {"productId": prod_b["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]
    admin = seed_admin_and_login(app)

    # Case 1: W1 passes pre-SKU lease guard for SKU B, then stalls over the network while R1
    # recovers SKU B and completes cancellation, and THEN W1's SKU B call raises PyMongoError.
    entered_sku2 = threading.Event()
    recovery_finished = threading.Event()
    w1_outcome: list[tuple] = []

    with app.app_context():
        db = get_db()
        orig_find_and_upd = db.products.find_one_and_update
        calls = {"n": 0}

        def w1_fails_in_flight_on_sku2(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc and threading.current_thread().name == "StaleW1AfterR1":
                calls["n"] += 1
                if calls["n"] == 2:
                    entered_sku2.set()
                    recovery_finished.wait(timeout=5)
                    raise PyMongoError("Simulated transient failure in stale W1 on SKU B")
            return orig_find_and_upd(filter_doc, update_doc, **kwargs)

        def run_w1():
            with app.app_context():
                try:
                    admin_service.update_admin_order_status(ord_in_flight, {"status": "Cancelled"})
                    w1_outcome.append(("ok",))
                except Exception as exc:
                    w1_outcome.append(("err", getattr(exc, "status_code", 500), getattr(exc, "code", "")))

        with (
            patch.object(db.products, "find_one_and_update", side_effect=w1_fails_in_flight_on_sku2),
            patch.object(
                admin_service,
                "_compensate_stock_restore",
                wraps=admin_service._compensate_stock_restore,
            ) as comp_spy,
        ):
            t = threading.Thread(target=run_w1, name="StaleW1AfterR1")
            t.start()
            assert entered_sku2.wait(timeout=5)

            # Simulate lease expiry while W1's SKU B call is in-flight; R1 takes over and completes.
            db.orders.update_one(
                {"order_id": ord_in_flight},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=10)}},
            )
            recovered = admin_service.recover_stuck_order_restoration(
                db, db.orders.find_one({"order_id": ord_in_flight})
            )
            assert recovered is not None
            assert recovered["order_status"] == "Cancelled"
            assert recovered["stock_restoration_state"] == "completed"
            assert recovered["stock_restoration_fencing_token"] == 2
            recovery_finished.set()
            t.join(timeout=5)

        assert comp_spy.call_count == 0
        final_order = db.orders.find_one({"order_id": ord_in_flight})

    assert w1_outcome == [("err", 409, "CONCURRENT_ORDER_MODIFICATION")]
    assert final_order is not None
    assert final_order["order_status"] == "Cancelled"
    assert final_order["stock_restoration_state"] == "completed"
    # Stock after ord_in_flight (+2/+1) with ord_precheck (-1/-1) still pending: A=4, B=4
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 4
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 4

    # Case 2: W1 stalls BEFORE SKU B's lease_guard, R1 completes ord_precheck -> lease_guard catches cleanly
    sku1_done_2 = threading.Event()
    r1_done_2 = threading.Event()
    w1_outcome_2: list[tuple] = []

    with app.app_context():
        db = get_db()
        orig_2 = db.products.find_one_and_update

        def w1_stalls_before_guard(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc and threading.current_thread().name == "StaleW1PreGuard":
                res = orig_2(filter_doc, update_doc, **kwargs)
                sku1_done_2.set()
                r1_done_2.wait(timeout=5)
                return res
            return orig_2(filter_doc, update_doc, **kwargs)

        def run_w1_2():
            with app.app_context():
                order_out, replayed = admin_service.update_admin_order_status(
                    ord_precheck, {"status": "Cancelled"}
                )
                w1_outcome_2.append((order_out["status"], replayed))

        with patch.object(db.products, "find_one_and_update", side_effect=w1_stalls_before_guard):
            t2 = threading.Thread(target=run_w1_2, name="StaleW1PreGuard")
            t2.start()
            assert sku1_done_2.wait(timeout=5)
            db.orders.update_one(
                {"order_id": ord_precheck},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=10)}},
            )
            rec2 = admin_service.recover_stuck_order_restoration(
                db, db.orders.find_one({"order_id": ord_precheck})
            )
            assert rec2 is not None and rec2["stock_restoration_state"] == "completed"
            r1_done_2.set()
            t2.join(timeout=5)

    assert w1_outcome_2 == [("Cancelled", True)]
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 5
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 5

    # Repeated cancellation after recovery must stay idempotent without double-restoring
    replay = admin.put(
        f"/api/admin/orders/{ord_in_flight}/status",
        json={"status": "Cancelled"},
        headers=CSRF_HEADERS,
    )
    assert replay.status_code == 200
    assert replay.get_json()["idempotentReplay"] is True
    assert client.get(f"/api/products/{prod_a['id']}").get_json()["product"]["stockCount"] == 5
    assert client.get(f"/api/products/{prod_b['id']}").get_json()["product"]["stockCount"] == 5


def test_stale_worker_resumption_while_recovery_is_still_processing(app, client):
    # Case A: Stale W1 checks lease cleanly before SKU B while R1 actively holds lease (fence=2)
    pa = create_sample_product(app, slug="midproc-a", stock_count=5)
    pb = create_sample_product(app, slug="midproc-b", stock_count=5)
    register_and_login(client, email="midproc@example.com")
    ord1 = _place_test_order(
        client,
        [{"productId": pa["id"], "quantity": 2}, {"productId": pb["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]
    ord2 = _place_test_order(
        client,
        [{"productId": pa["id"], "quantity": 1}, {"productId": pb["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]

    seed_admin_and_login(app)

    with app.app_context():
        db = get_db()
        orig_find_upd = db.products.find_one_and_update

        w1_sku1_done = threading.Event()
        r1_holds_lease = threading.Event()
        allow_r1_finish = threading.Event()
        w1_a_res: list[tuple] = []
        r1_a_res: list[dict | None] = []

        def interleaved_w1_r1(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc:
                name = threading.current_thread().name
                if name == "W1CleanPause":
                    res = orig_find_upd(filter_doc, update_doc, **kwargs)
                    w1_sku1_done.set()
                    r1_holds_lease.wait(timeout=5)
                    return res
                if name == "R1Holding":
                    r1_holds_lease.set()
                    allow_r1_finish.wait(timeout=5)
            return orig_find_upd(filter_doc, update_doc, **kwargs)

        def run_w1_a():
            with app.app_context():
                w1_a_res.append(admin_service.update_admin_order_status(ord1, {"status": "Cancelled"}))

        def run_r1_a():
            with app.app_context():
                doc = db.orders.find_one({"order_id": ord1})
                r1_a_res.append(admin_service.recover_stuck_order_restoration(db, doc))

        with patch.object(db.products, "find_one_and_update", side_effect=interleaved_w1_r1):
            tw = threading.Thread(target=run_w1_a, name="W1CleanPause")
            tr = threading.Thread(target=run_r1_a, name="R1Holding")
            tw.start()
            assert w1_sku1_done.wait(timeout=5)
            db.orders.update_one(
                {"order_id": ord1},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=10)}},
            )
            tr.start()
            assert r1_holds_lease.wait(timeout=5)
            # Let W1 resume SKU B while R1 still holds fence=2, then allow R1 to complete within poll window
            threading.Timer(0.05, allow_r1_finish.set).start()
            tw.join(timeout=5)
            tr.join(timeout=5)

        assert r1_a_res[0] is not None
        assert r1_a_res[0]["stock_restoration_state"] == "completed"
        assert r1_a_res[0]["stock_restoration_fencing_token"] == 2
        assert w1_a_res[0][0]["status"] == "Cancelled"
        # Net stock across ord1 (+2/+1 restored) and open ord2 (-1/-1 pending): pa=4, pb=4
        assert client.get(f"/api/products/{pa['id']}").get_json()["product"]["stockCount"] == 4
        assert client.get(f"/api/products/{pb['id']}").get_json()["product"]["stockCount"] == 4

        # Case B: Stale W1 hits PyMongoError in-flight on SKU B WHILE R1 actively holds lease on ord2
        w1_b_sku2_entered = threading.Event()
        r1_b_holding = threading.Event()
        w1_b_can_fail = threading.Event()
        allow_r1_b_finish = threading.Event()
        w1_b_err: list[tuple] = []
        r1_b_res: list[dict | None] = []
        w1_b_calls = {"n": 0}

        def interleaved_err(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc:
                name = threading.current_thread().name
                if name == "W1ErrWhileR1":
                    w1_b_calls["n"] += 1
                    if w1_b_calls["n"] == 2:
                        w1_b_sku2_entered.set()
                        w1_b_can_fail.wait(timeout=5)
                        raise PyMongoError("W1 SKU B error while R1 holds lease")
                if name == "R1HoldingB":
                    r1_b_holding.set()
                    allow_r1_b_finish.wait(timeout=5)
            return orig_find_upd(filter_doc, update_doc, **kwargs)

        def run_w1_b():
            with app.app_context():
                try:
                    admin_service.update_admin_order_status(ord2, {"status": "Cancelled"})
                except Exception as exc:
                    w1_b_err.append((getattr(exc, "status_code", 500), getattr(exc, "code", "")))

        def run_r1_b():
            with app.app_context():
                doc = db.orders.find_one({"order_id": ord2})
                r1_b_res.append(admin_service.recover_stuck_order_restoration(db, doc))

        with (
            patch.object(db.products, "find_one_and_update", side_effect=interleaved_err),
            patch.object(
                admin_service,
                "_compensate_stock_restore",
                wraps=admin_service._compensate_stock_restore,
            ) as comp_spy_b,
        ):
            tw2 = threading.Thread(target=run_w1_b, name="W1ErrWhileR1")
            tr2 = threading.Thread(target=run_r1_b, name="R1HoldingB")
            tw2.start()
            assert w1_b_sku2_entered.wait(timeout=5)
            db.orders.update_one(
                {"order_id": ord2},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=10)}},
            )
            tr2.start()
            assert r1_b_holding.wait(timeout=5)
            w1_b_can_fail.set()
            tw2.join(timeout=5)
            # Verify R1's active lease & fence=2 remained untouched while W1 exited 409 without compensating
            assert comp_spy_b.call_count == 0
            active_doc = db.orders.find_one({"order_id": ord2})
            assert active_doc is not None
            assert active_doc["stock_restoration_state"] == "restoring"
            assert active_doc["stock_restoration_fencing_token"] == 2
            allow_r1_b_finish.set()
            tr2.join(timeout=5)

    assert w1_b_err == [(409, "CONCURRENT_ORDER_MODIFICATION")]
    assert r1_b_res[0] is not None
    assert r1_b_res[0]["stock_restoration_state"] == "completed"
    assert client.get(f"/api/products/{pa['id']}").get_json()["product"]["stockCount"] == 5
    assert client.get(f"/api/products/{pb['id']}").get_json()["product"]["stockCount"] == 5


def test_two_recovery_workers_compete_and_stale_recovery_worker_is_fenced(app, client):
    pa = create_sample_product(app, slug="rec-compete-a", stock_count=5)
    pb = create_sample_product(app, slug="rec-compete-b", stock_count=5)
    register_and_login(client, email="reccompete@example.com")
    ord_race = _place_test_order(
        client,
        [{"productId": pa["id"], "quantity": 2}, {"productId": pb["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]
    ord_stale_r1 = _place_test_order(
        client,
        [{"productId": pa["id"], "quantity": 1}, {"productId": pb["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]

    with app.app_context():
        db = get_db()
        # Part A: Two recovery workers compete simultaneously after crash expiry -> exactly ONE runs restore & bumps fence
        tx1 = "tr-race-rec-1"
        db.orders.update_one(
            {"order_id": ord_race},
            {
                "$set": {
                    "order_status": "Cancelled",
                    "stock_restored": True,
                    "stock_restoration_state": "restoring",
                    "stock_restored_transition_id": tx1,
                    "stock_restoration_lease_owner": "crashed-w1",
                    "stock_restoration_fencing_token": 1,
                    "stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=30),
                }
            },
        )
        barrier = threading.Barrier(2)
        outcomes: list[dict | None] = []
        lock = threading.Lock()

        with patch.object(
            admin_service,
            "_apply_product_stock_restore",
            wraps=admin_service._apply_product_stock_restore,
        ) as apply_spy:

            def direct_recover():
                with app.app_context():
                    doc = db.orders.find_one({"order_id": ord_race})
                    barrier.wait(timeout=5)
                    res = admin_service.recover_stuck_order_restoration(db, doc)
                    with lock:
                        outcomes.append(res)

            t1 = threading.Thread(target=direct_recover)
            t2 = threading.Thread(target=direct_recover)
            t1.start()
            t2.start()
            t1.join(timeout=5)
            t2.join(timeout=5)

            assert apply_spy.call_count == 1

        assert all(d is not None and d["stock_restoration_fencing_token"] == 2 for d in outcomes)
        assert db.orders.find_one({"order_id": ord_race})["stock_restoration_state"] == "completed"
        assert db.products.find_one({"slug": "rec-compete-a"})["stock_count"] == 4
        assert db.products.find_one({"slug": "rec-compete-b"})["stock_count"] == 4

        # Part B: Stale recovery worker R1 loses its own lease to R2 (fence 2 -> fence 3)
        # R1 MUST NOT complete R2's active work AND MUST NOT release R2's lease on error.
        tx2 = "tr-race-rec-2"
        db.orders.update_one(
            {"order_id": ord_stale_r1},
            {
                "$set": {
                    "order_status": "Cancelled",
                    "stock_restored": True,
                    "stock_restoration_state": "restoring",
                    "stock_restored_transition_id": tx2,
                    "stock_restoration_lease_owner": "crashed-w1",
                    "stock_restoration_fencing_token": 1,
                    "stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=30),
                }
            },
        )
        orig_find_upd = db.products.find_one_and_update
        r1_sku2_entered = threading.Event()
        r1_can_fail = threading.Event()
        r2_holds_lease = threading.Event()
        r2_can_finish = threading.Event()
        r1_exc: list[str] = []
        r2_out: list[dict | None] = []
        r1_calls = {"n": 0}

        def r1_fails_after_r2_steals(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc:
                name = threading.current_thread().name
                if name == "StaleR1Err":
                    r1_calls["n"] += 1
                    if r1_calls["n"] == 2:
                        r1_sku2_entered.set()
                        r1_can_fail.wait(timeout=5)
                        raise PyMongoError("Transient failure in stale R1 after losing lease")
                if name == "ActiveR2":
                    r2_holds_lease.set()
                    r2_can_finish.wait(timeout=5)
            return orig_find_upd(filter_doc, update_doc, **kwargs)

        def run_stale_r1():
            with app.app_context():
                try:
                    admin_service.recover_stuck_order_restoration(
                        db, db.orders.find_one({"order_id": ord_stale_r1})
                    )
                except Exception as exc:
                    r1_exc.append(type(exc).__name__)

        def run_r2():
            with app.app_context():
                r2_out.append(
                    admin_service.recover_stuck_order_restoration(
                        db, db.orders.find_one({"order_id": ord_stale_r1})
                    )
                )

        with patch.object(db.products, "find_one_and_update", side_effect=r1_fails_after_r2_steals):
            tr1 = threading.Thread(target=run_stale_r1, name="StaleR1Err")
            tr2 = threading.Thread(target=run_r2, name="ActiveR2")
            tr1.start()
            assert r1_sku2_entered.wait(timeout=5)
            # Expire R1's lease and let R2 claim fence=3 while pausing on SKU B
            db.orders.update_one(
                {"order_id": ord_stale_r1},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=10)}},
            )
            tr2.start()
            assert r2_holds_lease.wait(timeout=5)
            r2_snapshot_before_r1_err = db.orders.find_one({"order_id": ord_stale_r1})
            r1_can_fail.set()
            tr1.join(timeout=5)

            # Stale R1's fenced lease release MUST NOT alter R2's lease expiry or owner
            r2_after_r1_err = db.orders.find_one({"order_id": ord_stale_r1})
            assert r2_after_r1_err["stock_restoration_fencing_token"] == 3
            assert (
                r2_after_r1_err["stock_restoration_lease_owner"]
                == r2_snapshot_before_r1_err["stock_restoration_lease_owner"]
            )
            assert (
                r2_after_r1_err["stock_restoration_lease_expires_at"]
                == r2_snapshot_before_r1_err["stock_restoration_lease_expires_at"]
            )
            r2_can_finish.set()
            tr2.join(timeout=5)

        assert r1_exc == ["PyMongoError"]
        assert r2_out[0] is not None and r2_out[0]["stock_restoration_state"] == "completed"
        assert db.products.find_one({"slug": "rec-compete-a"})["stock_count"] == 5
        assert db.products.find_one({"slug": "rec-compete-b"})["stock_count"] == 5


def test_stale_worker_exception_does_not_compensate_or_reset_fenced_order(app, client):
    pa = create_sample_product(app, slug="comp-fence-a", stock_count=5)
    pb = create_sample_product(app, slug="comp-fence-b", stock_count=5)
    register_and_login(client, email="compfence@example.com")
    order_id = _place_test_order(
        client,
        [{"productId": pa["id"], "quantity": 2}, {"productId": pb["id"], "quantity": 1}],
    ).get_json()["order"]["orderId"]

    with app.app_context():
        db = get_db()
        orig_find_upd = db.products.find_one_and_update
        calls = {"n": 0}
        entered_sku2 = threading.Event()
        proceed_to_fail = threading.Event()
        outcomes: list[tuple] = []

        def w1_fails_in_flight_after_expiry(filter_doc, update_doc, **kwargs):
            if "$addToSet" in update_doc and threading.current_thread().name == "ExpiredW1":
                calls["n"] += 1
                if calls["n"] == 2:
                    entered_sku2.set()
                    proceed_to_fail.wait(timeout=5)
                    raise PyMongoError("Simulated failure after W1 lease expired in-flight")
            return orig_find_upd(filter_doc, update_doc, **kwargs)

        def run_expired_w1():
            with app.app_context():
                try:
                    admin_service.update_admin_order_status(order_id, {"status": "Cancelled"})
                except Exception as exc:
                    outcomes.append((getattr(exc, "status_code", 500), getattr(exc, "code", "")))

        with (
            patch.object(db.products, "find_one_and_update", side_effect=w1_fails_in_flight_after_expiry),
            patch.object(
                admin_service,
                "_compensate_stock_restore",
                wraps=admin_service._compensate_stock_restore,
            ) as comp_spy,
        ):
            t = threading.Thread(target=run_expired_w1, name="ExpiredW1")
            t.start()
            assert entered_sku2.wait(timeout=5)
            # Even BEFORE any recovery worker runs, once W1's lease expires it must NEVER roll back
            # (leaving tx_id + Cancelled/restoring safe for recovery instead of introducing a race).
            db.orders.update_one(
                {"order_id": order_id},
                {"$set": {"stock_restoration_lease_expires_at": utcnow() - timedelta(seconds=5)}},
            )
            proceed_to_fail.set()
            t.join(timeout=5)

        assert comp_spy.call_count == 0
        assert outcomes == [(409, "CONCURRENT_ORDER_MODIFICATION")]
        stuck_doc = db.orders.find_one({"order_id": order_id})
        assert stuck_doc["order_status"] == "Cancelled"
        assert stuck_doc["stock_restoration_state"] == "restoring"
        # SKU A stays restored at 5 (not compensated blindly), and recovery cleanly finishes SKU B (4 -> 5)
        assert db.products.find_one({"slug": "comp-fence-a"})["stock_count"] == 5
        recovered = admin_service.recover_stuck_order_restoration(db, stuck_doc)
        assert recovered is not None
        assert recovered["stock_restoration_state"] == "completed"
        assert db.products.find_one({"slug": "comp-fence-a"})["stock_count"] == 5
        assert db.products.find_one({"slug": "comp-fence-b"})["stock_count"] == 5
