from __future__ import annotations

from typing import Any

from bson import ObjectId

from ..extensions import get_db
from ..utils import (
    ApiError,
    normalize_email,
    parse_object_id,
    validate_address_payload,
    validate_email_value,
    validate_full_name,
    validate_phone_number,
)
from ..utils.responses import format_iso, utcnow
from .auth_service import serialize_public_user
from .product_service import find_product_doc, serialize_product


def serialize_address(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "label": doc.get("label", "Address"),
        "recipientName": doc["full_name"],
        "phone": doc["phone"],
        "houseFlat": doc["house_flat"],
        "streetArea": doc["street_area"],
        "city": doc["city"],
        "state": doc["state"],
        "pincode": doc["pincode"],
        "landmark": doc.get("landmark"),
        "isDefault": bool(doc.get("is_default", False)),
        "createdAt": format_iso(doc.get("created_at")),
        "updatedAt": format_iso(doc.get("updated_at")),
    }


def update_customer_profile(user_doc: dict[str, Any], payload: dict[str, Any]) -> dict[str, Any]:
    """Update only safe profile attributes (`fullName`, `phone`, optional `email`); forbid role edits."""
    field_errors: dict[str, str] = {}
    updates: dict[str, Any] = {}

    if "fullName" in payload:
        full_name = str(payload.get("fullName") or "").strip()
        if err := validate_full_name(full_name):
            field_errors["fullName"] = err
        else:
            updates["full_name"] = full_name

    if "phone" in payload:
        phone = str(payload.get("phone") or "").strip()
        if err := validate_phone_number(phone):
            field_errors["phone"] = err
        else:
            updates["phone"] = phone

    db = get_db()
    if "email" in payload:
        email = normalize_email(payload.get("email"))
        if err := validate_email_value(email):
            field_errors["email"] = err
        elif email != user_doc["email"] and db.users.find_one(
            {"email": email, "_id": {"$ne": user_doc["_id"]}}
        ):
            field_errors["email"] = "This email address is already registered."
        else:
            updates["email"] = email

    if field_errors:
        raise ApiError(
            "Please fix the highlighted profile fields.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    if not updates:
        return serialize_public_user(user_doc)

    updates["updated_at"] = utcnow()
    db.users.update_one({"_id": user_doc["_id"]}, {"$set": updates})
    refreshed = db.users.find_one({"_id": user_doc["_id"]})
    assert refreshed is not None
    return serialize_public_user(refreshed)


def list_customer_addresses(user_id: ObjectId) -> list[dict[str, Any]]:
    db = get_db()
    docs = list(db.addresses.find({"customer_id": user_id}))
    docs.sort(key=lambda d: (not bool(d.get("is_default")), format_iso(d.get("created_at")) or ""))
    return [serialize_address(doc) for doc in docs]


def create_customer_address(user_id: ObjectId, payload: dict[str, Any]) -> dict[str, Any]:
    cleaned, errors = validate_address_payload(payload, require_label=True)
    if errors:
        raise ApiError(
            "Please check the highlighted address fields.",
            status_code=422,
            field_errors=errors,
            code="VALIDATION_ERROR",
        )

    db = get_db()
    existing_count = db.addresses.count_documents({"customer_id": user_id})
    should_be_default = bool(payload.get("isDefault")) or existing_count == 0
    now = utcnow()

    if should_be_default and existing_count > 0:
        db.addresses.update_many(
            {"customer_id": user_id, "is_default": True},
            {"$set": {"is_default": False, "updated_at": now}},
        )

    doc = {
        "customer_id": user_id,
        **cleaned,
        "is_default": should_be_default,
        "created_at": now,
        "updated_at": now,
    }
    res = db.addresses.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_address(doc)


def update_customer_address(
    user_id: ObjectId,
    address_id: str,
    payload: dict[str, Any],
) -> dict[str, Any]:
    addr_oid = parse_object_id(address_id, "address id")
    db = get_db()
    existing = db.addresses.find_one({"_id": addr_oid, "customer_id": user_id})
    if not existing:
        raise ApiError("Address not found.", status_code=404, code="ADDRESS_NOT_FOUND")

    cleaned, errors = validate_address_payload(payload, require_label=True)
    if errors:
        raise ApiError(
            "Please check the highlighted address fields.",
            status_code=422,
            field_errors=errors,
            code="VALIDATION_ERROR",
        )

    now = utcnow()
    want_default = bool(payload.get("isDefault")) or bool(existing.get("is_default"))
    if want_default:
        db.addresses.update_many(
            {"customer_id": user_id, "_id": {"$ne": addr_oid}},
            {"$set": {"is_default": False, "updated_at": now}},
        )

    updates = {
        **cleaned,
        "is_default": want_default,
        "updated_at": now,
    }
    db.addresses.update_one({"_id": addr_oid, "customer_id": user_id}, {"$set": updates})
    refreshed = db.addresses.find_one({"_id": addr_oid})
    assert refreshed is not None
    return serialize_address(refreshed)


def delete_customer_address(user_id: ObjectId, address_id: str) -> None:
    addr_oid = parse_object_id(address_id, "address id")
    db = get_db()
    deleted = db.addresses.find_one_and_delete({"_id": addr_oid, "customer_id": user_id})
    if not deleted:
        raise ApiError("Address not found.", status_code=404, code="ADDRESS_NOT_FOUND")

    if deleted.get("is_default"):
        fallback = db.addresses.find_one({"customer_id": user_id})
        if fallback:
            db.addresses.update_one(
                {"_id": fallback["_id"]},
                {"$set": {"is_default": True, "updated_at": utcnow()}},
            )


def get_customer_wishlist(user_id: ObjectId) -> dict[str, Any]:
    db = get_db()
    doc = db.wishlists.find_one({"customer_id": user_id})
    raw_ids = doc.get("product_ids", []) if doc else []

    products: list[dict[str, Any]] = []
    valid_ids: list[str] = []
    for pid in raw_ids:
        product_doc = find_product_doc(str(pid))
        if product_doc:
            canonical_id = str(product_doc["_id"])
            if canonical_id not in valid_ids:
                valid_ids.append(canonical_id)
                products.append(serialize_product(product_doc))

    return {
        "productIds": valid_ids,
        "products": products,
        "updatedAt": format_iso(doc.get("updated_at")) if doc else None,
    }


def add_to_customer_wishlist(user_id: ObjectId, product_identifier: str) -> dict[str, Any]:
    product_doc = find_product_doc(product_identifier)
    if not product_doc:
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    db = get_db()
    now = utcnow()
    canonical_id = str(product_doc["_id"])

    db.wishlists.update_one(
        {"customer_id": user_id},
        {
            "$addToSet": {"product_ids": canonical_id},
            "$set": {"updated_at": now},
            "$setOnInsert": {"customer_id": user_id},
        },
        upsert=True,
    )
    return get_customer_wishlist(user_id)


def remove_from_customer_wishlist(user_id: ObjectId, product_identifier: str) -> dict[str, Any]:
    product_doc = find_product_doc(product_identifier)
    targets = [product_identifier]
    if product_doc:
        targets.append(str(product_doc["_id"]))
        targets.append(product_doc["slug"])

    db = get_db()
    db.wishlists.update_one(
        {"customer_id": user_id},
        {"$pull": {"product_ids": {"$in": targets}}, "$set": {"updated_at": utcnow()}},
    )
    return get_customer_wishlist(user_id)
