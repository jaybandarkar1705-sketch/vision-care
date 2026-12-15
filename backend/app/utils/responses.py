from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from flask import Response, jsonify


def utcnow() -> datetime:
    """Return timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


def format_iso(value: Any) -> Any:
    """Convert datetime or ObjectId cleanly for JSON API serialization."""
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat().replace("+00:00", "Z")
    if isinstance(value, ObjectId):
        return str(value)
    return value


def serialize_doc(value: Any) -> Any:
    """Recursively convert MongoDB values (`ObjectId`, `datetime`) into JSON-safe values."""
    if isinstance(value, dict):
        return {k: serialize_doc(v) for k, v in value.items()}
    if isinstance(value, list):
        return [serialize_doc(item) for item in value]
    return format_iso(value)


def success_response(
    data: dict[str, Any] | None = None,
    message: str | None = None,
    status_code: int = 200,
) -> tuple[Response, int]:
    """Return unified JSON envelope for successful API responses."""
    payload: dict[str, Any] = {"success": True}
    if message:
        payload["message"] = message
    if data:
        payload.update(serialize_doc(data))
    return jsonify(payload), status_code


def error_response(
    message: str,
    status_code: int = 400,
    code: str = "BAD_REQUEST",
    field_errors: dict[str, str] | None = None,
) -> tuple[Response, int]:
    """Return unified JSON error response without raising."""
    payload: dict[str, Any] = {
        "success": False,
        "error": code,
        "message": message,
    }
    if field_errors:
        payload["fieldErrors"] = field_errors
    return jsonify(payload), status_code
