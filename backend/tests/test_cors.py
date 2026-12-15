from __future__ import annotations

import pytest

from app import config as app_config
from app import create_app
from tests.conftest import CSRF_HEADERS, create_sample_product, register_and_login

DEV_ORIGIN = "http://localhost:5173"
ALT_LOOPBACK_ORIGIN = "http://127.0.0.1:5173"


def test_preflight_options_auth_me_and_login_allow_localhost_5173(client):
    me_preflight = client.options(
        "/api/auth/me",
        headers={
            "Origin": DEV_ORIGIN,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "x-requested-with",
        },
    )
    assert me_preflight.status_code == 200
    assert me_preflight.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert me_preflight.headers.get("Access-Control-Allow-Credentials") == "true"
    assert "x-requested-with" in (me_preflight.headers.get("Access-Control-Allow-Headers") or "").lower()
    allowed_methods = {
        m.strip().upper()
        for m in (me_preflight.headers.get("Access-Control-Allow-Methods") or "").split(",")
        if m.strip()
    }
    assert allowed_methods == {"GET", "POST", "PUT", "DELETE", "OPTIONS"}
    assert "PATCH" not in allowed_methods

    login_preflight = client.options(
        "/api/auth/login",
        headers={
            "Origin": DEV_ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, x-requested-with",
        },
    )
    assert login_preflight.status_code == 200
    assert login_preflight.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert login_preflight.headers.get("Access-Control-Allow-Credentials") == "true"
    allow_headers = {
        h.strip().lower()
        for h in (login_preflight.headers.get("Access-Control-Allow-Headers") or "").split(",")
        if h.strip()
    }
    assert allow_headers == {"content-type", "x-requested-with"}

    # Disallowed custom headers are not reflected; allowed Idempotency-Key is permitted.
    orders_preflight = client.options(
        "/api/orders",
        headers={
            "Origin": DEV_ORIGIN,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, idempotency-key, x-evil-header",
        },
    )
    assert orders_preflight.status_code == 200
    order_allow_headers = {
        h.strip().lower()
        for h in (orders_preflight.headers.get("Access-Control-Allow-Headers") or "").split(",")
        if h.strip()
    }
    assert order_allow_headers == {"content-type", "idempotency-key"}
    assert "x-evil-header" not in order_allow_headers


def test_development_config_preserves_localhost_5173_even_when_env_targets_127_0_0_1(test_db):
    dev_cfg = app_config.BaseConfig(
        FLASK_ENV="development",
        TESTING=False,
        SECRET_KEY="dev-secret-key-for-cors-test-only-01",
        JWT_SECRET_KEY="dev-jwt-key-for-cors-test-only-0001",
        MONGODB_URI="mongodb://127.0.0.1:27017",
        CORS_ORIGINS=[ALT_LOOPBACK_ORIGIN],
        RATELIMIT_STORAGE_URI="memory://",
    )
    dev_app = create_app(dev_cfg, db_override=test_db)
    dev_client = dev_app.test_client()

    for origin in (DEV_ORIGIN, ALT_LOOPBACK_ORIGIN):
        res = dev_client.options(
            "/api/auth/me",
            headers={
                "Origin": origin,
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "x-requested-with",
            },
        )
        assert res.status_code == 200
        assert res.headers.get("Access-Control-Allow-Origin") == origin
        assert res.headers.get("Access-Control-Allow-Credentials") == "true"


def test_authenticated_flow_with_cors_preserves_cookies_and_csrf(client):
    unauth_me = client.get(
        "/api/auth/me",
        headers={"Origin": DEV_ORIGIN, "X-Requested-With": "XMLHttpRequest"},
    )
    assert unauth_me.status_code == 401
    assert unauth_me.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert unauth_me.headers.get("Access-Control-Allow-Credentials") == "true"

    reg = register_and_login(client, email="cors.customer@example.com")
    assert reg.status_code == 201

    client.post("/api/auth/logout", headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN})

    login_res = client.post(
        "/api/auth/login",
        json={"email": "cors.customer@example.com", "password": "Vision@2026!"},
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN},
    )
    assert login_res.status_code == 200
    assert login_res.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert login_res.headers.get("Access-Control-Allow-Credentials") == "true"

    cookies_header = "\n".join(login_res.headers.getlist("Set-Cookie"))
    assert "HttpOnly" in cookies_header
    assert "SameSite=Lax" in cookies_header

    me_res = client.get(
        "/api/auth/me",
        headers={"Origin": DEV_ORIGIN, "X-Requested-With": "XMLHttpRequest"},
    )
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["email"] == "cors.customer@example.com"
    assert me_res.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert me_res.headers.get("Access-Control-Allow-Credentials") == "true"

    # CSRF check must still reject state-changing cookie requests without X-Requested-With.
    csrf_blocked = client.post("/api/auth/logout", headers={"Origin": DEV_ORIGIN})
    assert csrf_blocked.status_code == 403
    assert csrf_blocked.get_json()["error"] == "CSRF_HEADER_REQUIRED"
    assert csrf_blocked.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert csrf_blocked.headers.get("Access-Control-Allow-Credentials") == "true"


def test_disallowed_origins_production_mode_and_wildcard_rejection(test_db):
    prod_app = create_app(
        app_config.TestConfig(
            FLASK_ENV="production",
            CORS_ORIGINS=["https://shop.sakharkarvision.example"],
        ),
        db_override=test_db,
    )
    prod_client = prod_app.test_client()

    blocked_dev_origin = prod_client.options(
        "/api/auth/me",
        headers={
            "Origin": DEV_ORIGIN,
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "x-requested-with",
        },
    )
    assert blocked_dev_origin.headers.get("Access-Control-Allow-Origin") is None

    evil_origin = prod_client.get(
        "/api/auth/me",
        headers={"Origin": "https://evil.example.com", "X-Requested-With": "XMLHttpRequest"},
    )
    assert evil_origin.headers.get("Access-Control-Allow-Origin") is None

    allowed_prod = prod_client.options(
        "/api/auth/login",
        headers={
            "Origin": "https://shop.sakharkarvision.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type, x-requested-with",
        },
    )
    assert allowed_prod.status_code == 200
    assert (
        allowed_prod.headers.get("Access-Control-Allow-Origin")
        == "https://shop.sakharkarvision.example"
    )
    assert allowed_prod.headers.get("Access-Control-Allow-Credentials") == "true"

    with pytest.raises(RuntimeError, match="Wildcard CORS origins"):
        app_config.TestConfig(CORS_ORIGINS=["*"])


def test_preflight_options_do_not_consume_rate_limit_and_429_retains_cors(test_db):
    limited_app = create_app(
        app_config.TestConfig(AUTH_LOGIN_LIMIT="1 per minute"),
        db_override=test_db,
    )
    limited_client = limited_app.test_client()

    # Multiple OPTIONS preflights must never exhaust the 1/minute login rate limit.
    for _ in range(3):
        opt = limited_client.options(
            "/api/auth/login",
            headers={
                "Origin": DEV_ORIGIN,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type, x-requested-with",
            },
        )
        assert opt.status_code == 200
        assert opt.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN

    first_attempt = limited_client.post(
        "/api/auth/login",
        json={"email": "missing@example.com", "password": "Vision@2026!"},
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN},
    )
    assert first_attempt.status_code == 401
    assert first_attempt.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN

    rate_limited = limited_client.post(
        "/api/auth/login",
        json={"email": "missing@example.com", "password": "Vision@2026!"},
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN},
    )
    assert rate_limited.status_code == 429
    assert rate_limited.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert rate_limited.headers.get("Access-Control-Allow-Credentials") == "true"


def test_cookie_attributes_and_place_order_requires_cookie_and_csrf(app, client):
    product = create_sample_product(app, price_inr=3690, stock_count=5)

    reg = register_and_login(client, email="checkout.cookie@example.com")
    assert reg.status_code == 201
    client.post("/api/auth/logout", headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN})

    login_res = client.post(
        "/api/auth/login",
        json={"email": "checkout.cookie@example.com", "password": "Vision@2026!"},
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN},
    )
    assert login_res.status_code == 200

    set_cookies = login_res.headers.getlist("Set-Cookie")
    access_cookie = next((c for c in set_cookies if c.startswith("svc_access_token=")), "")
    refresh_cookie = next((c for c in set_cookies if c.startswith("svc_refresh_token=")), "")
    assert "HttpOnly" in access_cookie
    assert "SameSite=Lax" in access_cookie
    assert "Path=/" in access_cookie
    assert "Domain=" not in access_cookie
    assert "HttpOnly" in refresh_cookie
    assert "SameSite=Lax" in refresh_cookie
    assert "Path=/api/auth" in refresh_cookie
    assert "Domain=" not in refresh_cookie

    order_payload = {
        "items": [
            {
                "productId": product["id"],
                "variantName": "Deep Navy",
                "variantHex": "#101B2D",
                "quantity": 1,
            }
        ],
        "shippingAddress": {
            "houseFlat": "42 Oak Residency",
            "streetArea": "MG Road",
            "city": "Pune",
            "state": "Maharashtra",
            "pincode": "411001",
        },
        "paymentMethod": "cod",
    }

    # Without cookies (as happens when a browser drops cross-site SameSite=Lax cookies),
    # /api/auth/me and /api/orders must fail cleanly with 401 UNAUTHORIZED.
    unauth_client = app.test_client(use_cookies=False)
    no_cookie_order = unauth_client.post(
        "/api/orders",
        json=order_payload,
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN, "Idempotency-Key": "idem-no-cookie"},
    )
    assert no_cookie_order.status_code == 401
    assert no_cookie_order.get_json()["error"] == "UNAUTHORIZED"

    # With cookie but without X-Requested-With header, CSRF guard must reject with 403.
    missing_csrf_order = client.post(
        "/api/orders",
        json=order_payload,
        headers={"Origin": DEV_ORIGIN, "Idempotency-Key": "idem-no-csrf"},
    )
    assert missing_csrf_order.status_code == 403
    assert missing_csrf_order.get_json()["error"] == "CSRF_HEADER_REQUIRED"

    # With cookie + CSRF header + CORS origin, /api/auth/me and POST /api/orders succeed.
    me_res = client.get(
        "/api/auth/me",
        headers={"Origin": DEV_ORIGIN, "X-Requested-With": "XMLHttpRequest"},
    )
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["email"] == "checkout.cookie@example.com"

    ok_order = client.post(
        "/api/orders",
        json=order_payload,
        headers={**CSRF_HEADERS, "Origin": DEV_ORIGIN, "Idempotency-Key": "idem-ok-cookie"},
    )
    assert ok_order.status_code == 201
    assert ok_order.headers.get("Access-Control-Allow-Origin") == DEV_ORIGIN
    assert ok_order.headers.get("Access-Control-Allow-Credentials") == "true"
    assert ok_order.get_json()["order"]["pricing"]["finalTotalInr"] == 3839


def test_production_https_cors_defaults_cookies_to_secure_samesite_none_for_checkout(
    monkeypatch, test_db
):
    from unittest.mock import patch

    monkeypatch.delenv("COOKIE_SECURE", raising=False)
    monkeypatch.delenv("COOKIE_SAMESITE", raising=False)

    vercel_origin = "https://vision-care-beige.vercel.app"
    prod_cfg = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="p" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb://127.0.0.1:27017/dummy",
        CORS_ORIGINS=[vercel_origin],
        RATELIMIT_ENABLED=False,
    )
    assert prod_cfg.COOKIE_SECURE is True
    assert prod_cfg.COOKIE_SAMESITE == "None"

    with patch("app.load_dotenv"):
        prod_app = create_app(prod_cfg, db_override=test_db)

    product = create_sample_product(prod_app, slug="prod-checkout-frame", price_inr=3690, stock_count=5)
    client = prod_app.test_client()

    reg = client.post(
        "/api/auth/register",
        base_url="https://vision-care-api.onrender.com",
        json={
            "fullName": "Production Buyer",
            "email": "prod.buyer@example.com",
            "phone": "+91 98200 11223",
            "password": "Vision@2026!",
            "confirmPassword": "Vision@2026!",
        },
        headers={**CSRF_HEADERS, "Origin": vercel_origin},
    )
    assert reg.status_code == 201

    set_cookies = reg.headers.getlist("Set-Cookie")
    access_cookie = next((c for c in set_cookies if c.startswith("svc_access_token=")), "")
    refresh_cookie = next((c for c in set_cookies if c.startswith("svc_refresh_token=")), "")
    assert "HttpOnly" in access_cookie
    assert "Secure" in access_cookie
    assert "SameSite=None" in access_cookie
    assert "HttpOnly" in refresh_cookie
    assert "Secure" in refresh_cookie
    assert "SameSite=None" in refresh_cookie

    me_res = client.get(
        "/api/auth/me",
        base_url="https://vision-care-api.onrender.com",
        headers={"Origin": vercel_origin, "X-Requested-With": "XMLHttpRequest"},
    )
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["email"] == "prod.buyer@example.com"

    # Simulate HTTPS cross-origin browser requests carrying Secure cookies cleanly.
    ok_order = client.post(
        "/api/orders",
        base_url="https://vision-care-api.onrender.com",
        json={
            "items": [
                {
                    "productId": product["id"],
                    "variantName": "Deep Navy",
                    "variantHex": "#101B2D",
                    "quantity": 1,
                }
            ],
            "shippingAddress": {
                "houseFlat": "42 Oak Residency",
                "streetArea": "MG Road",
                "city": "Pune",
                "state": "Maharashtra",
                "pincode": "411001",
            },
            "paymentMethod": "cod",
        },
        headers={
            **CSRF_HEADERS,
            "Origin": vercel_origin,
            "Idempotency-Key": "prod-cross-site-idem-1",
        },
    )
    assert ok_order.status_code == 201
    assert ok_order.headers.get("Access-Control-Allow-Origin") == vercel_origin
    assert ok_order.headers.get("Access-Control-Allow-Credentials") == "true"


def test_production_config_rejects_invalid_samesite_and_enforces_secure_for_none():
    with pytest.raises(RuntimeError, match="COOKIE_SAMESITE"):
        app_config.BaseConfig(COOKIE_SAMESITE="invalid")

    cfg = app_config.BaseConfig(
        FLASK_ENV="production",
        SECRET_KEY="p" * 48,
        JWT_SECRET_KEY="j" * 48,
        MONGODB_URI="mongodb://127.0.0.1:27017/dummy",
        CORS_ORIGINS=["https://vision-care-beige.vercel.app"],
        COOKIE_SECURE=False,
        COOKIE_SAMESITE="None",
        RATELIMIT_STORAGE_URI="redis://127.0.0.1:6379/0",
    )
    assert cfg.COOKIE_SECURE is True
    assert cfg.COOKIE_SAMESITE == "None"
