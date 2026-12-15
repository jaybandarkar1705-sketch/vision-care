from __future__ import annotations

from types import SimpleNamespace

from tests.conftest import CSRF_HEADERS, register_and_login


def _make_google_claims(**overrides):
    claims = {
        "iss": "https://accounts.google.com",
        "aud": "placeholder-google-client-id",
        "sub": "google-sub-1234567890",
        "email": "priya.google@example.com",
        "email_verified": True,
        "name": "Priya Vision",
    }
    claims.update(overrides)
    return claims


def test_google_login_missing_config_returns_503(app, client):
    app.config["GOOGLE_CLIENT_ID"] = ""
    res = client.post(
        "/api/auth/google",
        json={"credential": "dummy-id-token"},
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 503
    assert res.get_json()["error"] == "GOOGLE_AUTH_UNCONFIGURED"


def test_google_login_rejects_invalid_token_and_audience_mismatch(app, client, monkeypatch):
    app.config["GOOGLE_CLIENT_ID"] = "placeholder-google-client-id"

    def _raise_value_error(token, request_adapter, audience):
        raise ValueError("Invalid token")

    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        _raise_value_error,
    )

    invalid_res = client.post(
        "/api/auth/google",
        json={"credential": "bad-token"},
        headers=CSRF_HEADERS,
    )
    assert invalid_res.status_code == 401
    assert invalid_res.get_json()["error"] == "INVALID_GOOGLE_TOKEN"

    # Defense-in-depth: unexpected audience/issuer from verifier must also fail
    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: _make_google_claims(aud="different-client-id"),
    )
    aud_res = client.post(
        "/api/auth/google",
        json={"credential": "token-wrong-aud"},
        headers=CSRF_HEADERS,
    )
    assert aud_res.status_code == 401
    assert aud_res.get_json()["error"] == "INVALID_GOOGLE_TOKEN"


def test_google_login_rejects_unverified_email(app, client, monkeypatch):
    app.config["GOOGLE_CLIENT_ID"] = "placeholder-google-client-id"
    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: _make_google_claims(email_verified=False),
    )

    res = client.post(
        "/api/auth/google",
        json={"credential": "unverified-email-token"},
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 403
    assert res.get_json()["error"] == "GOOGLE_EMAIL_UNVERIFIED"


def test_google_login_creates_customer_issues_cookies_and_reuses_google_sub(app, client, monkeypatch):
    from app.extensions import get_db

    app.config["GOOGLE_CLIENT_ID"] = "placeholder-google-client-id"
    seen_calls: list[tuple[str, str]] = []

    def _fake_verify(token, request_adapter, audience):
        seen_calls.append((token, audience))
        assert request_adapter is not None
        return _make_google_claims()

    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        _fake_verify,
    )

    first = client.post(
        "/api/auth/google",
        json={"credential": "valid-google-token-1"},
        headers=CSRF_HEADERS,
    )
    assert first.status_code == 200
    body = first.get_json()
    assert body["user"]["email"] == "priya.google@example.com"
    assert body["user"]["fullName"] == "Priya Vision"
    assert body["user"]["role"] == "customer"
    assert body["user"]["status"] == "active"
    assert body["user"]["phone"] == ""
    assert seen_calls == [("valid-google-token-1", "placeholder-google-client-id")]

    # Cookie-backed session works identically with protected endpoints
    me_res = client.get("/api/auth/me")
    assert me_res.status_code == 200
    assert me_res.get_json()["user"]["email"] == "priya.google@example.com"

    # Password login on a Google-only account returns clean 401 without erroring
    pw_attempt = client.post(
        "/api/auth/login",
        json={"email": "priya.google@example.com", "password": "AnyPassword@123!"},
        headers=CSRF_HEADERS,
    )
    assert pw_attempt.status_code == 401
    assert pw_attempt.get_json()["error"] == "INVALID_CREDENTIALS"

    # Subsequent Google Sign-In with same sub reuses existing customer record cleanly
    second = client.post(
        "/api/auth/google",
        json={"credential": "valid-google-token-2"},
        headers=CSRF_HEADERS,
    )
    assert second.status_code == 200
    assert second.get_json()["user"]["id"] == body["user"]["id"]

    with app.app_context():
        db = get_db()
        assert db.users.count_documents({"email": "priya.google@example.com"}) == 1
        stored = db.users.find_one({"email": "priya.google@example.com"})
        assert stored is not None
        assert stored["google_sub"] == "google-sub-1234567890"
        assert stored["auth_provider"] == "google"
        assert "password_hash" not in stored


def test_google_login_blocks_existing_password_account_auto_link_and_admin_escalation(
    app, client, monkeypatch
):
    from app.extensions import get_db
    from app.services import auth_service

    app.config["GOOGLE_CLIENT_ID"] = "placeholder-google-client-id"

    # 1. Existing password customer with matching email must NOT auto-link
    reg = register_and_login(
        client,
        full_name="Existing Password User",
        email="existing@example.com",
        password="Vision@2026!",
    )
    assert reg.status_code == 201
    client.post("/api/auth/logout", headers=CSRF_HEADERS)

    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: _make_google_claims(
            sub="google-sub-attacker",
            email="existing@example.com",
        ),
    )

    conflict = client.post(
        "/api/auth/google",
        json={"credential": "valid-token-matching-email"},
        headers=CSRF_HEADERS,
    )
    assert conflict.status_code == 409
    assert conflict.get_json()["error"] == "EMAIL_ACCOUNT_CONFLICT"

    with app.app_context():
        db = get_db()
        existing_doc = db.users.find_one({"email": "existing@example.com"})
        assert existing_doc is not None
        assert "google_sub" not in existing_doc

    # 2. Existing admin account (even if google_sub were set) must never log in via Google
    with app.app_context():
        db = get_db()
        admin_user = auth_service.create_admin_account(
            full_name="Store Admin",
            email_raw="admin.oauth@example.com",
            phone="+91 98200 11111",
            password="AdminStrong@2026!",
        )
        db.users.update_one(
            {"email": "admin.oauth@example.com"},
            {"$set": {"google_sub": "admin-linked-sub"}},
        )
        assert admin_user["role"] == "admin"

    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: _make_google_claims(
            sub="admin-linked-sub",
            email="admin.oauth@example.com",
        ),
    )
    admin_attempt = client.post(
        "/api/auth/google",
        json={"credential": "admin-google-token"},
        headers=CSRF_HEADERS,
    )
    assert admin_attempt.status_code == 403
    assert admin_attempt.get_json()["error"] == "GOOGLE_ADMIN_FORBIDDEN"


def test_google_login_rejects_inactive_google_account(app, client, monkeypatch):
    from app.extensions import get_db

    app.config["GOOGLE_CLIENT_ID"] = "placeholder-google-client-id"
    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: _make_google_claims(
            sub="suspended-sub-99",
            email="suspended.google@example.com",
        ),
    )

    first = client.post(
        "/api/auth/google",
        json={"credential": "valid-first"},
        headers=CSRF_HEADERS,
    )
    assert first.status_code == 200
    client.post("/api/auth/logout", headers=CSRF_HEADERS)

    with app.app_context():
        db = get_db()
        db.users.update_one(
            {"google_sub": "suspended-sub-99"},
            {"$set": {"status": "suspended"}},
        )

    blocked = client.post(
        "/api/auth/google",
        json={"credential": "valid-second"},
        headers=CSRF_HEADERS,
    )
    assert blocked.status_code == 403
    assert blocked.get_json()["error"] == "ACCOUNT_SUSPENDED"


def test_google_login_is_rate_limited(test_db, monkeypatch):
    from app import create_app
    from app.config import TestConfig

    cfg = TestConfig(AUTH_LOGIN_LIMIT="2 per minute")
    cfg.GOOGLE_CLIENT_ID = "placeholder-google-client-id"
    limited_app = create_app(cfg, db_override=test_db)
    limited_client = limited_app.test_client()

    monkeypatch.setattr(
        "app.services.auth_service.google_id_token.verify_oauth2_token",
        lambda token, req, aud: SimpleNamespace(),  # non-dict fails cleanly with 401
    )

    for _ in range(2):
        r = limited_client.post(
            "/api/auth/google",
            json={"credential": "bad-token"},
            headers=CSRF_HEADERS,
        )
        assert r.status_code == 401

    limited = limited_client.post(
        "/api/auth/google",
        json={"credential": "bad-token"},
        headers=CSRF_HEADERS,
    )
    assert limited.status_code == 429
