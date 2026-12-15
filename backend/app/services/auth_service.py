from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta
from typing import Any

import jwt
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from flask import Response, current_app
from google.auth import exceptions as google_auth_exceptions
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pymongo.errors import DuplicateKeyError

from ..extensions import get_db, password_hasher
from ..utils import (
    ApiError,
    normalize_email,
    parse_object_id,
    validate_email_value,
    validate_full_name,
    validate_phone_number,
    validate_strong_password,
)
from ..utils.responses import format_iso, utcnow

DUMMY_PASSWORD_HASH = password_hasher.hash("Dummy-Verify-Timing-Guard#2026")


def serialize_public_user(user_doc: dict[str, Any]) -> dict[str, Any]:
    """Return safe user profile fields without ever exposing password_hash or secrets."""
    return {
        "id": str(user_doc["_id"]),
        "fullName": user_doc["full_name"],
        "email": user_doc["email"],
        "phone": user_doc.get("phone", ""),
        "role": user_doc.get("role", "customer"),
        "status": user_doc.get("status", "active"),
        "createdAt": format_iso(user_doc.get("created_at")),
        "updatedAt": format_iso(user_doc.get("updated_at")),
    }


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _issue_token_pair(user_doc: dict[str, Any]) -> tuple[str, str]:
    now = utcnow()
    cfg = current_app.config
    secret = cfg["JWT_SECRET_KEY"]

    access_jti = secrets.token_urlsafe(24)
    refresh_jti = secrets.token_urlsafe(32)
    user_id_str = str(user_doc["_id"])

    access_payload = {
        "sub": user_id_str,
        "role": user_doc.get("role", "customer"),
        "type": "access",
        "jti": access_jti,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=int(cfg["ACCESS_TOKEN_EXPIRY"]))).timestamp()),
    }

    refresh_exp = now + timedelta(seconds=int(cfg["REFRESH_TOKEN_EXPIRY"]))
    refresh_payload = {
        "sub": user_id_str,
        "type": "refresh",
        "jti": refresh_jti,
        "iat": int(now.timestamp()),
        "exp": int(refresh_exp.timestamp()),
    }

    db = get_db()
    db.refresh_tokens.insert_one(
        {
            "token_id": refresh_jti,
            "user_id": user_doc["_id"],
            "created_at": now,
            "expires_at": refresh_exp,
            "revoked_at": None,
        }
    )

    access_token = jwt.encode(access_payload, secret, algorithm="HS256")
    refresh_token = jwt.encode(refresh_payload, secret, algorithm="HS256")
    return access_token, refresh_token


def attach_auth_cookies(
    response: Response,
    access_token: str,
    refresh_token: str,
) -> Response:
    """Store short-lived access and refresh tokens exclusively inside httpOnly cookies."""
    cfg = current_app.config
    common = {
        "httponly": True,
        "secure": bool(cfg["COOKIE_SECURE"]),
        "samesite": cfg["COOKIE_SAMESITE"],
        "domain": cfg["COOKIE_DOMAIN"],
    }
    response.set_cookie(
        cfg["ACCESS_COOKIE_NAME"],
        access_token,
        max_age=int(cfg["ACCESS_TOKEN_EXPIRY"]),
        path="/",
        **common,
    )
    response.set_cookie(
        cfg["REFRESH_COOKIE_NAME"],
        refresh_token,
        max_age=int(cfg["REFRESH_TOKEN_EXPIRY"]),
        path="/api/auth",
        **common,
    )
    return response


def clear_auth_cookies(response: Response) -> Response:
    """Expire both auth cookies cleanly upon logout."""
    cfg = current_app.config
    common = {
        "httponly": True,
        "secure": bool(cfg["COOKIE_SECURE"]),
        "samesite": cfg["COOKIE_SAMESITE"],
        "domain": cfg["COOKIE_DOMAIN"],
    }
    response.delete_cookie(cfg["ACCESS_COOKIE_NAME"], path="/", **common)
    response.delete_cookie(cfg["REFRESH_COOKIE_NAME"], path="/api/auth", **common)
    return response


def decode_access_token(token: str) -> dict[str, Any]:
    try:
        payload = jwt.decode(
            token,
            current_app.config["JWT_SECRET_KEY"],
            algorithms=["HS256"],
        )
    except jwt.ExpiredSignatureError as exc:
        raise ApiError("Session expired.", status_code=401, code="TOKEN_EXPIRED") from exc
    except jwt.PyJWTError as exc:
        raise ApiError("Invalid session token.", status_code=401, code="INVALID_TOKEN") from exc

    if payload.get("type") != "access" or not payload.get("jti"):
        raise ApiError("Invalid access token type.", status_code=401, code="INVALID_TOKEN")
    return payload


def register_customer(payload: dict[str, Any]) -> tuple[dict[str, Any], str, str]:
    """Validate and register a standard customer account with Argon2 hashing."""
    field_errors: dict[str, str] = {}

    full_name = str(payload.get("fullName") or "").strip()
    email = normalize_email(payload.get("email"))
    phone = str(payload.get("phone") or "").strip()
    password = payload.get("password") or ""
    confirm_password = payload.get("confirmPassword")

    if err := validate_full_name(full_name):
        field_errors["fullName"] = err
    if err := validate_email_value(email):
        field_errors["email"] = err
    if err := validate_phone_number(phone):
        field_errors["phone"] = err
    if err := validate_strong_password(password):
        field_errors["password"] = err
    if confirm_password is not None and password != confirm_password:
        field_errors["confirmPassword"] = "Passwords do not match."

    if field_errors:
        raise ApiError(
            "Please review the highlighted registration fields.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    db = get_db()
    if db.users.find_one({"email": email}):
        raise ApiError(
            "An account with this email address already exists.",
            status_code=409,
            field_errors={"email": "This email address is already registered."},
            code="EMAIL_ALREADY_EXISTS",
        )

    now = utcnow()
    doc = {
        "full_name": full_name,
        "email": email,
        "phone": phone,
        "password_hash": password_hasher.hash(password),
        # Never allow client payloads to set privileged roles on public signup.
        "role": "customer",
        "status": "active",
        "created_at": now,
        "updated_at": now,
    }

    try:
        res = db.users.insert_one(doc)
    except DuplicateKeyError as exc:
        raise ApiError(
            "An account with this email address already exists.",
            status_code=409,
            field_errors={"email": "This email address is already registered."},
            code="EMAIL_ALREADY_EXISTS",
        ) from exc

    doc["_id"] = res.inserted_id
    access_token, refresh_token = _issue_token_pair(doc)
    return serialize_public_user(doc), access_token, refresh_token


def login_user(payload: dict[str, Any]) -> tuple[dict[str, Any], str, str]:
    """Verify email/password via Argon2 and issue fresh session cookies."""
    field_errors: dict[str, str] = {}
    email = normalize_email(payload.get("email"))
    password = payload.get("password") or ""

    if err := validate_email_value(email):
        field_errors["email"] = err
    if not isinstance(password, str) or len(password) < 6:
        field_errors["password"] = "Password is required."

    if field_errors:
        raise ApiError(
            "Please provide valid login credentials.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    db = get_db()
    user = db.users.find_one({"email": email})
    if not user:
        try:
            password_hasher.verify(DUMMY_PASSWORD_HASH, password)
        except (VerifyMismatchError, InvalidHashError):
            pass
        raise ApiError(
            "Invalid email address or password.",
            status_code=401,
            code="INVALID_CREDENTIALS",
        )

    stored_hash = user.get("password_hash")
    if not isinstance(stored_hash, str) or not stored_hash:
        try:
            password_hasher.verify(DUMMY_PASSWORD_HASH, password)
        except (VerifyMismatchError, InvalidHashError):
            pass
        raise ApiError(
            "Invalid email address or password.",
            status_code=401,
            code="INVALID_CREDENTIALS",
        )

    try:
        password_hasher.verify(stored_hash, password)
    except (VerifyMismatchError, InvalidHashError) as exc:
        raise ApiError(
            "Invalid email address or password.",
            status_code=401,
            code="INVALID_CREDENTIALS",
        ) from exc

    if user.get("status") != "active":
        raise ApiError(
            "This account has been suspended or disabled.",
            status_code=403,
            code="ACCOUNT_SUSPENDED",
        )

    if password_hasher.check_needs_rehash(stored_hash):
        db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"password_hash": password_hasher.hash(password), "updated_at": utcnow()}},
        )

    access_token, refresh_token = _issue_token_pair(user)
    return serialize_public_user(user), access_token, refresh_token


GOOGLE_ALLOWED_ISSUERS = frozenset({"accounts.google.com", "https://accounts.google.com"})


def _verify_google_credential(credential: str, client_id: str) -> dict[str, Any]:
    """Verify a Google Identity Services ID token against Google's certs and expected audience."""
    try:
        idinfo = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            client_id,
        )
    except ValueError as exc:
        raise ApiError(
            "Invalid or expired Google Sign-In credential.",
            status_code=401,
            code="INVALID_GOOGLE_TOKEN",
        ) from exc
    except google_auth_exceptions.GoogleAuthError as exc:
        raise ApiError(
            "Unable to verify Google Sign-In credential right now.",
            status_code=503,
            code="GOOGLE_VERIFICATION_UNAVAILABLE",
        ) from exc

    if not isinstance(idinfo, dict):
        raise ApiError(
            "Invalid Google Sign-In credential payload.",
            status_code=401,
            code="INVALID_GOOGLE_TOKEN",
        )

    issuer = str(idinfo.get("iss") or "").strip()
    if issuer not in GOOGLE_ALLOWED_ISSUERS or str(idinfo.get("aud") or "").strip() != client_id:
        raise ApiError(
            "Google credential audience or issuer mismatch.",
            status_code=401,
            code="INVALID_GOOGLE_TOKEN",
        )
    return idinfo


def authenticate_with_google(payload: dict[str, Any]) -> tuple[dict[str, Any], str, str]:
    """
    Authenticate or register a customer using a verified Google Identity Services ID token.
    Never links existing email/password accounts automatically and never grants admin access.
    """
    client_id = str(current_app.config.get("GOOGLE_CLIENT_ID") or "").strip()
    if not client_id:
        raise ApiError(
            "Google Sign-In is not configured on the backend server.",
            status_code=503,
            code="GOOGLE_AUTH_UNCONFIGURED",
        )

    credential = str(
        payload.get("credential") or payload.get("idToken") or payload.get("id_token") or ""
    ).strip()
    if not credential or len(credential) > 8192:
        raise ApiError(
            "A valid Google ID token credential is required.",
            status_code=422,
            field_errors={"credential": "Google ID token credential is required."},
            code="VALIDATION_ERROR",
        )

    idinfo = _verify_google_credential(credential, client_id)

    google_sub = str(idinfo.get("sub") or "").strip()
    if not google_sub:
        raise ApiError(
            "Google credential is missing a valid account subject.",
            status_code=401,
            code="INVALID_GOOGLE_TOKEN",
        )

    if idinfo.get("email_verified") is not True:
        raise ApiError(
            "Your Google email address must be verified before signing in.",
            status_code=403,
            code="GOOGLE_EMAIL_UNVERIFIED",
        )

    email = normalize_email(idinfo.get("email"))
    if validate_email_value(email) is not None:
        raise ApiError(
            "Google credential does not contain a valid email address.",
            status_code=401,
            code="INVALID_GOOGLE_TOKEN",
        )

    db = get_db()
    user = db.users.find_one({"google_sub": google_sub})
    if user:
        if user.get("role") != "customer":
            raise ApiError(
                "Administrator accounts cannot sign in with Google.",
                status_code=403,
                code="GOOGLE_ADMIN_FORBIDDEN",
            )
        if user.get("status") != "active":
            raise ApiError(
                "This account has been suspended or disabled.",
                status_code=403,
                code="ACCOUNT_SUSPENDED",
            )
        access_token, refresh_token = _issue_token_pair(user)
        return serialize_public_user(user), access_token, refresh_token

    existing_email_user = db.users.find_one({"email": email})
    if existing_email_user:
        raise ApiError(
            "An account with this email address already exists. "
            "Sign in with your email and password or link accounts securely.",
            status_code=409,
            code="EMAIL_ACCOUNT_CONFLICT",
        )

    raw_name = str(
        idinfo.get("name") or idinfo.get("given_name") or email.split("@", 1)[0] or "Google Customer"
    ).strip()
    full_name = raw_name[:100] if len(raw_name) >= 2 else "Google Customer"

    now = utcnow()
    doc = {
        "full_name": full_name,
        "email": email,
        "phone": "",
        "auth_provider": "google",
        "google_sub": google_sub,
        "email_verified": True,
        "role": "customer",
        "status": "active",
        "created_at": now,
        "updated_at": now,
    }

    try:
        res = db.users.insert_one(doc)
        doc["_id"] = res.inserted_id
    except DuplicateKeyError as exc:
        raced_user = db.users.find_one({"google_sub": google_sub})
        if raced_user:
            if raced_user.get("role") != "customer":
                raise ApiError(
                    "Administrator accounts cannot sign in with Google.",
                    status_code=403,
                    code="GOOGLE_ADMIN_FORBIDDEN",
                ) from exc
            if raced_user.get("status") != "active":
                raise ApiError(
                    "This account has been suspended or disabled.",
                    status_code=403,
                    code="ACCOUNT_SUSPENDED",
                ) from exc
            access_token, refresh_token = _issue_token_pair(raced_user)
            return serialize_public_user(raced_user), access_token, refresh_token
        raise ApiError(
            "An account with this email address already exists. "
            "Sign in with your email and password or link accounts securely.",
            status_code=409,
            code="EMAIL_ACCOUNT_CONFLICT",
        ) from exc

    access_token, refresh_token = _issue_token_pair(doc)
    return serialize_public_user(doc), access_token, refresh_token


def refresh_session(refresh_token: str | None) -> tuple[dict[str, Any], str, str]:
    """Validate and rotate an active refresh token cookie."""
    if not refresh_token:
        raise ApiError("Refresh session is missing.", status_code=401, code="NO_REFRESH_TOKEN")

    try:
        payload = jwt.decode(
            refresh_token,
            current_app.config["JWT_SECRET_KEY"],
            algorithms=["HS256"],
        )
    except jwt.ExpiredSignatureError as exc:
        raise ApiError("Refresh session expired.", status_code=401, code="REFRESH_EXPIRED") from exc
    except jwt.PyJWTError as exc:
        raise ApiError("Invalid refresh token.", status_code=401, code="INVALID_REFRESH_TOKEN") from exc

    if payload.get("type") != "refresh" or not payload.get("jti"):
        raise ApiError("Invalid refresh token payload.", status_code=401, code="INVALID_REFRESH_TOKEN")

    db = get_db()
    now = utcnow()
    token_record = db.refresh_tokens.find_one_and_update(
        {
            "token_id": payload["jti"],
            "revoked_at": None,
            "expires_at": {"$gt": now},
        },
        {"$set": {"revoked_at": now}},
    )
    if not token_record:
        raise ApiError("Refresh session revoked or expired.", status_code=401, code="REFRESH_REVOKED")

    user_oid = parse_object_id(payload.get("sub"), "subject")
    user = db.users.find_one({"_id": user_oid})
    if not user or user.get("status") != "active":
        raise ApiError("Account is inactive.", status_code=401, code="ACCOUNT_UNAVAILABLE")

    access_token, new_refresh_token = _issue_token_pair(user)
    return serialize_public_user(user), access_token, new_refresh_token


def logout_session(access_token: str | None, refresh_token: str | None) -> None:
    """Revoke both access token JTI and refresh token record cleanly."""
    db = get_db()
    secret = current_app.config["JWT_SECRET_KEY"]
    now = utcnow()

    if access_token:
        try:
            payload = jwt.decode(
                access_token,
                secret,
                algorithms=["HS256"],
                options={"verify_exp": False},
            )
            jti = payload.get("jti")
            exp_ts = payload.get("exp")
            if jti and exp_ts:
                from datetime import datetime, timezone

                expires_at = datetime.fromtimestamp(int(exp_ts), tz=timezone.utc)
                db.revoked_tokens.update_one(
                    {"jti": jti},
                    {"$setOnInsert": {"jti": jti, "expires_at": expires_at, "revoked_at": now}},
                    upsert=True,
                )
        except jwt.PyJWTError:
            pass

    if refresh_token:
        try:
            payload = jwt.decode(
                refresh_token,
                secret,
                algorithms=["HS256"],
                options={"verify_exp": False},
            )
            jti = payload.get("jti")
            if jti:
                db.refresh_tokens.update_one(
                    {"token_id": jti, "revoked_at": None},
                    {"$set": {"revoked_at": now}},
                )
        except jwt.PyJWTError:
            pass


def request_password_reset(email_raw: Any) -> str:
    """
    Create hashed password reset token if user exists without ever disclosing
    whether the supplied email is registered.
    """
    email = normalize_email(email_raw)
    if err := validate_email_value(email):
        raise ApiError(err, status_code=422, field_errors={"email": err}, code="VALIDATION_ERROR")

    db = get_db()
    user = db.users.find_one({"email": email, "status": "active"})
    if user and isinstance(user.get("password_hash"), str) and user["password_hash"]:
        raw_token = secrets.token_urlsafe(32)
        now = utcnow()
        expires_at = now + timedelta(seconds=int(current_app.config["RESET_TOKEN_EXPIRY"]))
        db.password_resets.insert_one(
            {
                "user_id": user["_id"],
                "token_hash": _hash_token(raw_token),
                "created_at": now,
                "expires_at": expires_at,
                "used_at": None,
            }
        )

    return (
        "If an account matches this email address, password reset instructions will be dispatched "
        "once transactional mail delivery is configured."
    )


def reset_password_with_token(payload: dict[str, Any]) -> None:
    """Consume a valid single-use reset token and rotate the user's password hash."""
    raw_token = str(payload.get("token") or "").strip()
    new_password = payload.get("password") or ""
    confirm_password = payload.get("confirmPassword")

    field_errors: dict[str, str] = {}
    if not raw_token:
        field_errors["token"] = "Password reset token is required."
    if err := validate_strong_password(new_password):
        field_errors["password"] = err
    if confirm_password is not None and new_password != confirm_password:
        field_errors["confirmPassword"] = "Passwords do not match."

    if field_errors:
        raise ApiError(
            "Please check the password reset form fields.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    db = get_db()
    now = utcnow()
    reset_doc = db.password_resets.find_one_and_update(
        {
            "token_hash": _hash_token(raw_token),
            "used_at": None,
            "expires_at": {"$gt": now},
        },
        {"$set": {"used_at": now}},
    )
    if not reset_doc:
        raise ApiError(
            "Password reset token is invalid or has expired.",
            status_code=400,
            code="INVALID_RESET_TOKEN",
        )

    user_id = reset_doc["user_id"]
    db.users.update_one(
        {"_id": user_id},
        {"$set": {"password_hash": password_hasher.hash(new_password), "updated_at": now}},
    )
    db.refresh_tokens.update_many(
        {"user_id": user_id, "revoked_at": None},
        {"$set": {"revoked_at": now}},
    )


def create_admin_account(
    *,
    full_name: str,
    email_raw: str,
    phone: str,
    password: str,
) -> dict[str, Any]:
    """Internal helper invoked by the protected admin bootstrap CLI script only."""
    email = normalize_email(email_raw)
    field_errors: dict[str, str] = {}

    if err := validate_full_name(full_name):
        field_errors["fullName"] = err
    if err := validate_email_value(email):
        field_errors["email"] = err
    if err := validate_phone_number(phone):
        field_errors["phone"] = err
    if err := validate_strong_password(password):
        field_errors["password"] = err

    if field_errors:
        raise ApiError(
            "Invalid admin account fields.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    db = get_db()
    if db.users.find_one({"email": email}):
        raise ApiError("An account with this email already exists.", status_code=409, code="CONFLICT")

    now = utcnow()
    doc = {
        "full_name": full_name.strip(),
        "email": email,
        "phone": phone.strip(),
        "password_hash": password_hasher.hash(password),
        "role": "admin",
        "status": "active",
        "created_at": now,
        "updated_at": now,
    }
    res = db.users.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_public_user(doc)
