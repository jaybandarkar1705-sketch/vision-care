from __future__ import annotations

from functools import wraps
from typing import Any, Callable

from flask import current_app, g, request

from ..extensions import get_db
from ..services.auth_service import decode_access_token
from ..utils import ApiError, parse_object_id


def enforce_csrf_header_if_cookie() -> None:
    """
    Protect cookie-authenticated state-changing endpoints against simple cross-site CSRF
    without storing sensitive tokens in frontend localStorage.
    """
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    if not request.path.startswith("/api/"):
        return

    has_auth_cookie = bool(
        request.cookies.get(current_app.config["ACCESS_COOKIE_NAME"])
        or request.cookies.get(current_app.config["REFRESH_COOKIE_NAME"])
    )
    if has_auth_cookie and request.headers.get("X-Requested-With") != "XMLHttpRequest":
        raise ApiError(
            "Missing required X-Requested-With security header.",
            status_code=403,
            code="CSRF_HEADER_REQUIRED",
        )


def _extract_access_token() -> str:
    cookie_name = current_app.config["ACCESS_COOKIE_NAME"]
    token = request.cookies.get(cookie_name)
    if token:
        return token

    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        candidate = auth_header[7:].strip()
        if candidate:
            return candidate

    raise ApiError(
        "Authentication is required to access this resource.",
        status_code=401,
        code="UNAUTHORIZED",
    )


def require_auth(fn: Callable[..., Any]) -> Callable[..., Any]:
    """Authenticate current customer/admin via verified non-revoked access token."""

    @wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        token = _extract_access_token()
        payload = decode_access_token(token)
        user_oid = parse_object_id(payload.get("sub"), "subject")

        db = get_db()
        if payload.get("jti") and db.revoked_tokens.find_one({"jti": payload["jti"]}):
            raise ApiError(
                "Session has been signed out. Please sign in again.",
                status_code=401,
                code="TOKEN_REVOKED",
            )

        user = db.users.find_one({"_id": user_oid})
        if not user or user.get("status") != "active":
            raise ApiError(
                "Account is unavailable or inactive.",
                status_code=401,
                code="ACCOUNT_UNAVAILABLE",
            )

        g.current_user = user
        g.access_payload = payload
        return fn(*args, **kwargs)

    return wrapper


def require_admin(fn: Callable[..., Any]) -> Callable[..., Any]:
    """Restrict access strictly to active authenticated admin accounts."""

    @wraps(fn)
    @require_auth
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        user = getattr(g, "current_user", None)
        if not user or user.get("role") != "admin":
            raise ApiError(
                "Administrator privileges are required for this action.",
                status_code=403,
                code="FORBIDDEN",
            )
        return fn(*args, **kwargs)

    return wrapper
