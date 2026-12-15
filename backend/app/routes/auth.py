from __future__ import annotations

from flask import Blueprint, current_app, g, request

from ..middleware import require_auth
from ..services import auth_service
from ..utils import ApiError, success_response

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@auth_bp.post("/register")
def register():
    payload = _json_body()
    user, access_token, refresh_token = auth_service.register_customer(payload)
    response, status = success_response(
        {"user": user},
        message="Account created successfully.",
        status_code=201,
    )
    return auth_service.attach_auth_cookies(response, access_token, refresh_token), status


@auth_bp.post("/login")
def login():
    payload = _json_body()
    user, access_token, refresh_token = auth_service.login_user(payload)
    response, status = success_response(
        {"user": user},
        message="Signed in successfully.",
        status_code=200,
    )
    return auth_service.attach_auth_cookies(response, access_token, refresh_token), status


@auth_bp.post("/google")
def google_login():
    payload = _json_body()
    user, access_token, refresh_token = auth_service.authenticate_with_google(payload)
    response, status = success_response(
        {"user": user},
        message="Signed in successfully.",
        status_code=200,
    )
    return auth_service.attach_auth_cookies(response, access_token, refresh_token), status


@auth_bp.post("/refresh")
def refresh():
    refresh_cookie = request.cookies.get(current_app.config["REFRESH_COOKIE_NAME"])
    user, access_token, refresh_token = auth_service.refresh_session(refresh_cookie)
    response, status = success_response({"user": user}, status_code=200)
    return auth_service.attach_auth_cookies(response, access_token, refresh_token), status


@auth_bp.post("/logout")
def logout():
    access_token = request.cookies.get(current_app.config["ACCESS_COOKIE_NAME"])
    if not access_token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            access_token = auth_header[7:].strip() or None
    refresh_cookie = request.cookies.get(current_app.config["REFRESH_COOKIE_NAME"])
    auth_service.logout_session(access_token, refresh_cookie)
    response, status = success_response(message="Signed out successfully.", status_code=200)
    return auth_service.clear_auth_cookies(response), status


@auth_bp.get("/me")
@require_auth
def me():
    return success_response({"user": auth_service.serialize_public_user(g.current_user)})


@auth_bp.post("/forgot-password")
def forgot_password():
    payload = _json_body()
    message = auth_service.request_password_reset(payload.get("email"))
    return success_response(message=message, status_code=200)


@auth_bp.post("/reset-password")
def reset_password():
    payload = _json_body()
    auth_service.reset_password_with_token(payload)
    return success_response(
        message="Password updated successfully. Please sign in with your new password.",
        status_code=200,
    )
