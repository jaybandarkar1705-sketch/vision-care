from __future__ import annotations

import base64
import binascii
import re
from typing import Any
from urllib.parse import urlsplit

from bson import ObjectId

from .errors import ApiError

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")
NAME_PATTERN = re.compile(r"^[a-zA-Z\s.'-]+$")
PHONE_CHARS_PATTERN = re.compile(r"^[+\d\s()-]+$")
PINCODE_PATTERN = re.compile(r"^[1-9]\d{5}$")
UPI_PATTERN = re.compile(r"^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$")
ASSET_IMAGE_URI_PATTERN = re.compile(r"^asset://[a-z0-9]+(?:-[a-z0-9]+)*/[1-9]\d{0,2}$")
DATA_IMAGE_URI_PATTERN = re.compile(
    r"^data:(image/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$",
    re.IGNORECASE,
)

ALLOWED_USER_ROLES = {"customer", "admin"}
ALLOWED_CATEGORIES = {"eyeglasses", "sunglasses", "premium-glasses"}
ALLOWED_COLLECTION_TAGS = {"classic", "minimal", "premium-frames"}
ALLOWED_FRAME_TYPES = {"full-rim", "semi-rimless", "round", "square", "aviator"}
ALLOWED_ORDER_STATUSES = (
    "Pending",
    "Confirmed",
    "Processing",
    "Shipped",
    "Delivered",
    "Cancelled",
)
TERMINAL_ORDER_STATUSES = {"Delivered", "Cancelled"}
ORDER_STATUS_TRANSITIONS: dict[str, tuple[str, ...]] = {
    "Pending": ("Confirmed", "Processing", "Cancelled"),
    "Confirmed": ("Processing", "Shipped", "Cancelled"),
    "Processing": ("Shipped", "Cancelled"),
    "Shipped": ("Delivered",),
    "Delivered": (),
    "Cancelled": (),
}
ALLOWED_PAYMENT_METHODS = {"upi", "card", "cod"}
ALLOWED_RASTER_DATA_MIMES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_URL_LENGTH = 2048


def _clean_str(raw: Any) -> str:
    """Safely extract stripped text only from strings without coercing lists/dicts/ints."""
    return raw.strip() if isinstance(raw, str) else ""


def normalize_email(raw: Any) -> str:
    return _clean_str(raw).lower()


def parse_object_id(raw_id: Any, field_name: str = "id") -> ObjectId:
    """Validate and parse a MongoDB ObjectId string cleanly."""
    if isinstance(raw_id, ObjectId):
        return raw_id
    cleaned = _clean_str(raw_id)
    if not cleaned or not ObjectId.is_valid(cleaned):
        raise ApiError(
            f"Invalid {field_name}.",
            status_code=400,
            code="INVALID_IDENTIFIER",
        )
    return ObjectId(cleaned)


def sanitize_regex_search(raw: Any) -> str:
    """Escape regex metacharacters to safely support substring product search."""
    trimmed = _clean_str(raw)[:80]
    return re.escape(trimmed) if trimmed else ""


def validate_email_value(raw: Any) -> str | None:
    trimmed = _clean_str(raw)
    if not trimmed:
        return "Email address is required."
    if len(trimmed) > 254 or not EMAIL_PATTERN.match(trimmed):
        return "Please enter a valid email address."
    return None


def validate_full_name(raw: Any) -> str | None:
    trimmed = _clean_str(raw)
    if not trimmed:
        return "Full name is required."
    if len(trimmed) < 2:
        return "Full name must be at least 2 characters."
    if len(trimmed) > 100:
        return "Full name must be under 100 characters."
    if not NAME_PATTERN.match(trimmed):
        return "Full name can only contain letters, spaces, periods, hyphens, or apostrophes."
    return None


def validate_phone_number(raw: Any) -> str | None:
    trimmed = _clean_str(raw)
    if not trimmed:
        return "Phone number is required."
    if not PHONE_CHARS_PATTERN.match(trimmed):
        return "Phone number contains invalid characters."
    digits = re.sub(r"\D", "", trimmed)
    if len(digits) < 10 or len(digits) > 15:
        return "Please enter a valid phone number (10-15 digits)."
    return None


def validate_strong_password(raw: Any) -> str | None:
    if not isinstance(raw, str) or not raw:
        return "Password is required."
    if len(raw) < 8:
        return "Password must be at least 8 characters."
    if not re.search(r"[A-Z]", raw) or not re.search(r"[a-z]", raw):
        return "Include both uppercase and lowercase letters."
    if not re.search(r"\d", raw):
        return "Include at least one number."
    if not re.search(r"[^A-Za-z0-9]", raw):
        return "Include at least one special character (e.g. !@#$)."
    return None


def validate_pincode(raw: Any) -> str | None:
    trimmed = _clean_str(raw)
    if not trimmed:
        return "PIN code is required."
    if not PINCODE_PATTERN.match(trimmed):
        return "Enter a valid 6-digit Indian PIN code."
    return None


def validate_upi_handle(raw: Any) -> str | None:
    trimmed = _clean_str(raw)
    if not trimmed:
        return "UPI ID is required."
    if not UPI_PATTERN.match(trimmed):
        return "Enter a valid UPI ID (e.g. name@upi)."
    return None


def validate_address_payload(
    payload: dict[str, Any],
    *,
    require_label: bool = True,
) -> tuple[dict[str, Any], dict[str, str]]:
    """Validate structured shipping/saved address payload cleanly without unsafe coercions."""
    errors: dict[str, str] = {}

    label = _clean_str(payload.get("label"))
    if require_label and len(label) < 2:
        errors["label"] = "Address label is required (at least 2 characters)."

    recipient_raw = payload.get("recipientName")
    if not isinstance(recipient_raw, str) or not recipient_raw.strip():
        recipient_raw = payload.get("fullName")
    if err := validate_full_name(recipient_raw):
        errors["recipientName"] = err

    phone_raw = payload.get("phone")
    if err := validate_phone_number(phone_raw):
        errors["phone"] = err

    house_flat = _clean_str(payload.get("houseFlat"))
    if not house_flat:
        errors["houseFlat"] = "House / Flat number is required."

    street_area = _clean_str(payload.get("streetArea"))
    if len(street_area) < 3:
        errors["streetArea"] = "Street / Area must be at least 3 characters."

    city = _clean_str(payload.get("city"))
    if len(city) < 2:
        errors["city"] = "City is required."

    state = _clean_str(payload.get("state"))
    if len(state) < 2:
        errors["state"] = "State is required."

    pincode_raw = payload.get("pincode")
    if err := validate_pincode(pincode_raw):
        errors["pincode"] = err

    landmark = _clean_str(payload.get("landmark"))

    cleaned = {
        "label": label or "Delivery Address",
        "full_name": _clean_str(recipient_raw),
        "phone": _clean_str(phone_raw),
        "house_flat": house_flat,
        "street_area": street_area,
        "city": city,
        "state": state,
        "pincode": _clean_str(pincode_raw),
        "landmark": landmark or None,
    }
    return cleaned, errors


def _has_valid_raster_magic(mime: str, raw_bytes: bytes) -> bool:
    if mime == "image/jpeg":
        return len(raw_bytes) >= 3 and raw_bytes[:3] == b"\xff\xd8\xff"
    if mime == "image/png":
        return len(raw_bytes) >= 8 and raw_bytes[:8] == b"\x89PNG\r\n\x1a\n"
    if mime == "image/webp":
        return len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP"
    return False


def validate_product_image_url(
    raw_value: Any,
    *,
    allow_http: bool = False,
    max_data_bytes: int = 524288,
) -> str | None:
    """
    Validate a product image URL/reference strictly:
    - HTTPS URLs (HTTP URLs only when `allow_http=True`, i.e. development)
    - Trusted internal `asset://<slug>/<index>` keys
    - Bounded, base64-valid JPEG/PNG/WebP data URLs verified by magic bytes
    Rejects `javascript:`, SVG data URLs, relative/malformed URLs, and oversized payloads.
    """
    if not isinstance(raw_value, str):
        return "Each product image must be a valid image URL string."

    value = raw_value.strip()
    if not value:
        return "Image URL entries cannot be blank."

    if any(ord(ch) < 32 or ord(ch) == 127 or ch.isspace() for ch in value):
        return "Image URLs must not contain whitespace or control characters."

    lowered = value.lower()

    if lowered.startswith("asset://"):
        if not ASSET_IMAGE_URI_PATTERN.match(value):
            return "Invalid internal asset image reference."
        return None

    if lowered.startswith("data:"):
        match = DATA_IMAGE_URI_PATTERN.match(value)
        if not match:
            return "Only base64 JPEG, PNG, or WebP raster data URLs are allowed (SVG is rejected)."

        mime = match.group(1).lower()
        b64_payload = match.group(2)
        if mime not in ALLOWED_RASTER_DATA_MIMES:
            return "Only JPEG, PNG, and WebP data URLs are allowed."

        max_b64_chars = ((max_data_bytes + 2) // 3) * 4
        if len(b64_payload) > max_b64_chars:
            return f"Uploaded image payload exceeds the {max_data_bytes // 1024} KiB limit."

        try:
            decoded = base64.b64decode(b64_payload, validate=True)
        except (binascii.Error, ValueError):
            return "Malformed base64 image payload."

        if len(decoded) == 0 or len(decoded) > max_data_bytes:
            return f"Uploaded image size must be between 1 byte and {max_data_bytes // 1024} KiB."

        if not _has_valid_raster_magic(mime, decoded):
            return "Image data payload signature does not match declared JPEG, PNG, or WebP format."

        return None

    if len(value) > MAX_IMAGE_URL_LENGTH:
        return "Image URL exceeds maximum permitted length."

    try:
        parsed = urlsplit(value)
        _ = parsed.port
    except ValueError:
        return "Malformed product image URL."

    scheme = (parsed.scheme or "").lower()
    if scheme == "https":
        pass
    elif scheme == "http":
        if not allow_http:
            return "HTTP image URLs are disabled outside development; use HTTPS."
    else:
        return "Only HTTPS URLs (HTTP in development), trusted asset:// refs, or JPEG/PNG/WebP data URLs are allowed."

    if not parsed.netloc or not parsed.hostname:
        return "Product image URL must include a valid host."
    if parsed.username is not None or parsed.password is not None:
        return "Product image URLs must not contain embedded credentials."
    if any(ch in value for ch in ("<", ">", '"', "'")):
        return "Product image URL contains invalid characters."

    return None
