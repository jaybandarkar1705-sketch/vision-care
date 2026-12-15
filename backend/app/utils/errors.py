from __future__ import annotations

from typing import Any

from flask import Flask, Response, current_app, jsonify
from flask_limiter.errors import RateLimitExceeded
from limits.errors import StorageError
from pymongo.errors import DuplicateKeyError, PyMongoError
from werkzeug.exceptions import HTTPException, TooManyRequests

try:
    from redis.exceptions import RedisError
except ImportError:  # pragma: no cover - optional when running without redis driver

    class RedisError(Exception):  # type: ignore[no-redef]
        pass


class ApiError(Exception):
    """Structured HTTP API error carrying status code and optional field-level messages."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        field_errors: dict[str, str] | None = None,
        code: str = "BAD_REQUEST",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.field_errors = field_errors or {}
        self.code = code


def _handle_api_error(exc: ApiError) -> tuple[Response, int]:
    payload: dict[str, Any] = {
        "success": False,
        "error": exc.code,
        "message": exc.message,
    }
    if exc.field_errors:
        payload["fieldErrors"] = exc.field_errors
    return jsonify(payload), exc.status_code


def _handle_duplicate_key(_exc: DuplicateKeyError) -> tuple[Response, int]:
    return (
        jsonify(
            {
                "success": False,
                "error": "CONFLICT",
                "message": "A record with this unique identifier already exists.",
            }
        ),
        409,
    )


def _handle_pymongo_error(_exc: PyMongoError) -> tuple[Response, int]:
    return (
        jsonify(
            {
                "success": False,
                "error": "DATABASE_UNAVAILABLE",
                "message": "Database operation failed or MongoDB connection is unavailable.",
            }
        ),
        503,
    )


def _handle_http_exception(exc: HTTPException) -> tuple[Response, int]:
    error_name = exc.name or "HTTP Error"
    status_code = exc.code if exc.code is not None else 500
    return (
        jsonify(
            {
                "success": False,
                "error": error_name.upper().replace(" ", "_"),
                "message": exc.description or error_name,
            }
        ),
        status_code,
    )


def _handle_unexpected_error(_exc: Exception) -> tuple[Response, int]:
    current_app.logger.exception("Unhandled backend exception")
    return (
        jsonify(
            {
                "success": False,
                "error": "INTERNAL_SERVER_ERROR",
                "message": "An unexpected server error occurred.",
            }
        ),
        500,
    )


def _handle_rate_limit(exc: HTTPException) -> tuple[Response, int, dict[str, str]]:
    resp = jsonify(
        {
            "success": False,
            "error": "RATE_LIMIT_EXCEEDED",
            "message": "Too many authentication requests. Please wait before trying again.",
        }
    )
    headers = exc.get_response().headers if hasattr(exc, "get_response") else {}
    safe_headers = {
        k: v
        for k, v in headers.items()
        if k.lower() in {"retry-after", "x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset"}
    }
    return resp, 429, safe_headers


def _handle_ratelimit_storage_error(_exc: Exception) -> tuple[Response, int]:
    return (
        jsonify(
            {
                "success": False,
                "error": "RATE_LIMITER_UNAVAILABLE",
                "message": "Authentication rate-limit storage is temporarily unavailable. Please try again shortly.",
            }
        ),
        503,
    )


def register_error_handlers(app: Flask) -> None:
    """Attach consistent JSON error handlers to the Flask app."""
    app.register_error_handler(ApiError, _handle_api_error)
    app.register_error_handler(DuplicateKeyError, _handle_duplicate_key)
    app.register_error_handler(PyMongoError, _handle_pymongo_error)
    app.register_error_handler(StorageError, _handle_ratelimit_storage_error)
    app.register_error_handler(RedisError, _handle_ratelimit_storage_error)
    app.register_error_handler(RateLimitExceeded, _handle_rate_limit)
    app.register_error_handler(TooManyRequests, _handle_rate_limit)
    app.register_error_handler(HTTPException, _handle_http_exception)
    app.register_error_handler(Exception, _handle_unexpected_error)
