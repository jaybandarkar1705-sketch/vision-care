from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta

import jwt

from app.extensions import get_db
from app.utils.responses import utcnow
from tests.conftest import CSRF_HEADERS, register_and_login


def test_registration_password_hashing_and_no_exposed_tokens(app, client):
    res = register_and_login(client, email="Test.User@Example.COM")
    assert res.status_code == 201
    body = res.get_json()
    assert body["success"] is True
    assert body["user"]["email"] == "test.user@example.com"
    assert body["user"]["role"] == "customer"
    assert "passwordHash" not in body["user"]
    assert "password_hash" not in body["user"]
    assert "accessToken" not in body
    assert "refreshToken" not in body

    with app.app_context():
        raw_user = get_db().users.find_one({"email": "test.user@example.com"})
        assert raw_user is not None
        assert raw_user["password_hash"] != "Vision@2026!"
        assert raw_user["password_hash"].startswith("$argon2")


def test_duplicate_email_rejected(client):
    first = register_and_login(client, email="dup@example.com")
    assert first.status_code == 201

    second_client = client.application.test_client()
    second = register_and_login(second_client, email="DUP@example.com")
    assert second.status_code == 409
    assert second.get_json()["error"] == "EMAIL_ALREADY_EXISTS"


def test_public_registration_cannot_assign_admin_role(client):
    res = client.post(
        "/api/auth/register",
        json={
            "fullName": "Sneaky User",
            "email": "sneaky@example.com",
            "phone": "+91 98200 11223",
            "password": "Vision@2026!",
            "confirmPassword": "Vision@2026!",
            "role": "admin",
        },
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 201
    assert res.get_json()["user"]["role"] == "customer"


def test_login_success_failure_and_logout_revocation(client):
    res = register_and_login(client, email="login@example.com")
    assert res.status_code == 201

    raw_cookies = res.headers.getlist("Set-Cookie")
    access_cookie_kv = next(
        (c.split(";", 1)[0] for c in raw_cookies if c.startswith("svc_access_token=")),
        "",
    )
    refresh_cookie_kv = next(
        (c.split(";", 1)[0] for c in raw_cookies if c.startswith("svc_refresh_token=")),
        "",
    )
    assert access_cookie_kv
    assert refresh_cookie_kv

    # Logout without CSRF header while holding session cookies must be blocked
    csrf_blocked = client.post("/api/auth/logout")
    assert csrf_blocked.status_code == 403
    assert csrf_blocked.get_json()["error"] == "CSRF_HEADER_REQUIRED"

    logout_res = client.post("/api/auth/logout", headers=CSRF_HEADERS)
    assert logout_res.status_code == 200
    cleared_headers = "\n".join(logout_res.headers.getlist("Set-Cookie"))
    assert "svc_access_token=;" in cleared_headers
    assert "svc_refresh_token=;" in cleared_headers

    # After logout, protected /me fails with UNAUTHORIZED (cookies cleared)
    missing = client.get("/api/auth/me")
    assert missing.status_code == 401
    assert missing.get_json()["error"] == "UNAUTHORIZED"

    # Replay the captured pre-logout access cookie using a stateless client (Werkzeug
    # default use_cookies=True wipes manual HTTP_COOKIE headers when its jar is empty).
    replay_client = client.application.test_client(use_cookies=False)
    replay = replay_client.get("/api/auth/me", headers={"Cookie": access_cookie_kv})
    assert replay.status_code == 401
    assert replay.get_json()["error"] == "TOKEN_REVOKED"

    # Replaying the captured refresh cookie after logout must also be rejected
    refresh_replay = replay_client.post(
        "/api/auth/refresh",
        headers={**CSRF_HEADERS, "Cookie": refresh_cookie_kv},
    )
    assert refresh_replay.status_code == 401
    assert refresh_replay.get_json()["error"] == "REFRESH_REVOKED"

    bad_pw = client.post(
        "/api/auth/login",
        json={"email": "login@example.com", "password": "WrongPassword!9"},
        headers=CSRF_HEADERS,
    )
    assert bad_pw.status_code == 401

    good = client.post(
        "/api/auth/login",
        json={"email": "login@example.com", "password": "Vision@2026!"},
        headers=CSRF_HEADERS,
    )
    assert good.status_code == 200
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.get_json()["user"]["email"] == "login@example.com"


def test_access_token_states_are_distinct(app, client):
    # 1. Missing token -> UNAUTHORIZED
    missing = client.get("/api/auth/me")
    assert missing.status_code == 401
    assert missing.get_json()["error"] == "UNAUTHORIZED"

    # 2. Malformed token -> INVALID_TOKEN
    stateless = app.test_client(use_cookies=False)
    malformed = stateless.get(
        "/api/auth/me",
        headers={"Cookie": "svc_access_token=not.a.valid.jwt"},
    )
    assert malformed.status_code == 401
    assert malformed.get_json()["error"] == "INVALID_TOKEN"

    # 3. Expired token -> TOKEN_EXPIRED
    past = utcnow() - timedelta(minutes=5)
    expired_jwt = jwt.encode(
        {
            "sub": "507f1f77bcf86cd799439011",
            "role": "customer",
            "type": "access",
            "jti": "expired-jti-check",
            "iat": int((past - timedelta(minutes=15)).timestamp()),
            "exp": int(past.timestamp()),
        },
        app.config["JWT_SECRET_KEY"],
        algorithm="HS256",
    )
    expired = stateless.get(
        "/api/auth/me",
        headers={"Cookie": f"svc_access_token={expired_jwt}"},
    )
    assert expired.status_code == 401
    assert expired.get_json()["error"] == "TOKEN_EXPIRED"


def test_forgot_password_non_enumerating_and_reset_flow(app, client):
    register_and_login(client, email="resetme@example.com")

    known = client.post(
        "/api/auth/forgot-password",
        json={"email": "resetme@example.com"},
        headers=CSRF_HEADERS,
    )
    unknown = client.post(
        "/api/auth/forgot-password",
        json={"email": "does-not-exist@example.com"},
        headers=CSRF_HEADERS,
    )
    assert known.status_code == 200
    assert unknown.status_code == 200
    assert known.get_json()["message"] == unknown.get_json()["message"]

    # Insert deterministic raw reset token hash cleanly for testing consumption
    raw_token = secrets.token_urlsafe(32)
    with app.app_context():
        db = get_db()
        user = db.users.find_one({"email": "resetme@example.com"})
        assert user is not None
        db.password_resets.insert_one(
            {
                "user_id": user["_id"],
                "token_hash": hashlib.sha256(raw_token.encode("utf-8")).hexdigest(),
                "created_at": utcnow(),
                "expires_at": utcnow() + timedelta(minutes=20),
                "used_at": None,
            }
        )

    reset_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "password": "NewStrong@2027!",
            "confirmPassword": "NewStrong@2027!",
        },
        headers=CSRF_HEADERS,
    )
    assert reset_res.status_code == 200

    # Reusing single-use token must fail
    reuse_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "password": "AnotherStrong@2027!",
            "confirmPassword": "AnotherStrong@2027!",
        },
        headers=CSRF_HEADERS,
    )
    assert reuse_res.status_code == 400

    login_new = client.post(
        "/api/auth/login",
        json={"email": "resetme@example.com", "password": "NewStrong@2027!"},
        headers=CSRF_HEADERS,
    )
    assert login_new.status_code == 200


def test_google_client_id_config_defaults_and_reads_env(monkeypatch, test_db):
    from app import create_app
    from app.config import BaseConfig, TestConfig

    monkeypatch.delenv("GOOGLE_CLIENT_ID", raising=False)
    default_cfg = BaseConfig()
    assert default_cfg.GOOGLE_CLIENT_ID == ""

    monkeypatch.setenv("GOOGLE_CLIENT_ID", "placeholder-oauth-client-id")
    configured = BaseConfig()
    assert configured.GOOGLE_CLIENT_ID == "placeholder-oauth-client-id"

    flask_app = create_app(TestConfig(), db_override=test_db)
    assert flask_app.config["GOOGLE_CLIENT_ID"] == "placeholder-oauth-client-id"
