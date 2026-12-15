from __future__ import annotations

import secrets
from typing import Any

from bson import ObjectId
from flask import current_app, has_app_context
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from ..extensions import get_db
from ..utils import (
    ALLOWED_PAYMENT_METHODS,
    ApiError,
    is_unsupported_transaction_error,
    run_mongo_transaction,
    supports_transactions,
    validate_address_payload,
    validate_email_value,
    validate_full_name,
    validate_phone_number,
    validate_upi_handle,
)
from ..utils.responses import format_iso, utcnow
from .product_service import find_product_doc

FREE_SHIPPING_THRESHOLD_INR = 3999
STANDARD_SHIPPING_INR = 149

COUPON_RULES: dict[str, dict[str, Any]] = {
    "VISION10": {
        "code": "VISION10",
        "type": "percent",
        "value": 10,
        "min_subtotal_inr": 0,
    },
    "WELCOME300": {
        "code": "WELCOME300",
        "type": "flat",
        "value": 300,
        "min_subtotal_inr": 2500,
    },
}


def _effective_product_price(product_doc: dict[str, Any]) -> int:
    disc = product_doc.get("discount_price_inr")
    if disc is not None:
        return int(disc)
    return int(product_doc["price_inr"])


def calculate_pricing_snapshot(
    resolved_lines: list[dict[str, Any]],
    raw_coupon_code: str = "",
) -> tuple[dict[str, Any], str | None]:
    """Authoritatively compute subtotal, coupon discount, shipping, and final total."""
    subtotal = sum(line["lineTotalInr"] for line in resolved_lines)
    normalized_code = str(raw_coupon_code or "").strip().upper()

    discount = 0
    applied_code: str | None = None
    coupon_error: str | None = None

    if normalized_code:
        rule = COUPON_RULES.get(normalized_code)
        if not rule:
            coupon_error = f'Coupon "{normalized_code}" was not recognized.'
        elif subtotal < rule["min_subtotal_inr"]:
            coupon_error = (
                f'Code {rule["code"]} requires a minimum subtotal of ₹{rule["min_subtotal_inr"]}.'
            )
        else:
            applied_code = rule["code"]
            if rule["type"] == "percent":
                discount = round((subtotal * rule["value"]) / 100)
            else:
                discount = min(subtotal, int(rule["value"]))

    discounted_subtotal = max(0, subtotal - discount)
    qualifies_free = subtotal == 0 or discounted_subtotal >= FREE_SHIPPING_THRESHOLD_INR
    shipping = 0 if qualifies_free else STANDARD_SHIPPING_INR
    final_total = 0 if subtotal == 0 else discounted_subtotal + shipping
    free_shipping_remaining = 0 if qualifies_free else max(0, FREE_SHIPPING_THRESHOLD_INR - discounted_subtotal)

    return (
        {
            "subtotalInr": subtotal,
            "discountInr": discount,
            "shippingInr": shipping,
            "finalTotalInr": final_total,
            "appliedCouponCode": applied_code,
            "freeShippingRemainingInr": free_shipping_remaining,
        },
        coupon_error,
    )


def _resolve_variant(product_doc: dict[str, Any], variant_name: str | None, variant_hex: str | None) -> dict[str, str]:
    variants = product_doc.get("variants") or [{"name": "Standard", "hex": "#101B2D"}]
    if variant_name:
        for v in variants:
            if v["name"].lower() == variant_name.strip().lower():
                return {"name": v["name"], "hex": v["hex"]}
        return {"name": variant_name.strip(), "hex": str(variant_hex or variants[0]["hex"])}
    return {"name": variants[0]["name"], "hex": variants[0]["hex"]}


def _hydrate_cart_lines(raw_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    lines: list[dict[str, Any]] = []
    for raw in raw_items:
        product = find_product_doc(str(raw.get("product_id", "")))
        if not product:
            continue
        stock_count = int(product.get("stock_count", 0))
        if not product.get("in_stock") or stock_count <= 0:
            continue
        qty = min(stock_count, max(1, int(raw.get("quantity", 1))))
        unit_price = _effective_product_price(product)
        variant = _resolve_variant(product, raw.get("variant_name"), raw.get("variant_hex"))
        images = product.get("images") or []
        lines.append(
            {
                "productId": str(product["_id"]),
                "slug": product["slug"],
                "name": product["name"],
                "category": product["category"],
                "variant": variant,
                "unitPriceInr": unit_price,
                "quantity": qty,
                "stockCount": stock_count,
                "lineTotalInr": unit_price * qty,
                "image": images[0] if images else "",
            }
        )
    return lines


def get_customer_cart(user_id: ObjectId, coupon_override: str | None = None) -> dict[str, Any]:
    db = get_db()
    cart_doc = db.carts.find_one({"customer_id": user_id})
    raw_items = cart_doc.get("items", []) if cart_doc else []
    stored_coupon = coupon_override if coupon_override is not None else (
        cart_doc.get("coupon_code", "") if cart_doc else ""
    )

    lines = _hydrate_cart_lines(raw_items)
    pricing, coupon_error = calculate_pricing_snapshot(lines, stored_coupon)
    total_count = sum(line["quantity"] for line in lines)

    return {
        "items": lines,
        "totalCount": total_count,
        "pricing": pricing,
        "couponError": coupon_error,
    }


def _parse_positive_int(raw: Any, field_name: str = "quantity") -> int:
    try:
        val = int(raw)
        if val < 1:
            raise ValueError
        return val
    except (TypeError, ValueError) as exc:
        raise ApiError(
            f"{field_name.capitalize()} must be a positive whole number.",
            status_code=422,
            field_errors={field_name: "Enter a quantity of at least 1."},
            code="INVALID_QUANTITY",
        ) from exc


def add_item_to_cart(user_id: ObjectId, payload: dict[str, Any]) -> dict[str, Any]:
    product_ref = str(payload.get("productId") or payload.get("slug") or "").strip()
    product = find_product_doc(product_ref)
    if not product:
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    stock_count = int(product.get("stock_count", 0))
    if not product.get("in_stock") or stock_count <= 0:
        raise ApiError("This item is currently out of stock.", status_code=409, code="OUT_OF_STOCK")

    qty = _parse_positive_int(payload.get("quantity", 1))
    variant = _resolve_variant(
        product,
        payload.get("variantName"),
        payload.get("variantHex"),
    )

    db = get_db()
    canonical_id = str(product["_id"])
    cart_doc = db.carts.find_one({"customer_id": user_id})
    items: list[dict[str, Any]] = list(cart_doc.get("items", [])) if cart_doc else []

    matched = next(
        (
            item
            for item in items
            if item["product_id"] == canonical_id
            and item.get("variant_name", "").lower() == variant["name"].lower()
        ),
        None,
    )

    new_qty = (matched["quantity"] + qty) if matched else qty
    if new_qty > stock_count:
        raise ApiError(
            f"Only {stock_count} unit(s) currently available in stock.",
            status_code=409,
            code="INSUFFICIENT_STOCK",
        )

    if matched:
        matched["quantity"] = new_qty
    else:
        items.append(
            {
                "product_id": canonical_id,
                "variant_name": variant["name"],
                "variant_hex": variant["hex"],
                "quantity": qty,
            }
        )

    db.carts.update_one(
        {"customer_id": user_id},
        {
            "$set": {"items": items, "updated_at": utcnow()},
            "$setOnInsert": {"customer_id": user_id, "coupon_code": ""},
        },
        upsert=True,
    )
    return get_customer_cart(user_id)


def update_cart_item(user_id: ObjectId, product_ref: str, payload: dict[str, Any]) -> dict[str, Any]:
    product = find_product_doc(product_ref)
    if not product:
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    stock_count = int(product.get("stock_count", 0))
    if not product.get("in_stock") or stock_count <= 0:
        raise ApiError("This item is currently out of stock.", status_code=409, code="OUT_OF_STOCK")

    qty = _parse_positive_int(payload.get("quantity"))
    if qty > stock_count:
        raise ApiError(
            f"Requested quantity exceeds available stock ({stock_count}).",
            status_code=409,
            code="INSUFFICIENT_STOCK",
        )

    db = get_db()
    cart_doc = db.carts.find_one({"customer_id": user_id})
    if not cart_doc or not cart_doc.get("items"):
        raise ApiError("Cart item not found.", status_code=404, code="CART_ITEM_NOT_FOUND")

    canonical_id = str(product["_id"])
    target_variant = str(payload.get("variantName") or "").strip().lower()
    items = list(cart_doc["items"])
    updated = False

    for item in items:
        if item["product_id"] == canonical_id:
            if not target_variant or item.get("variant_name", "").lower() == target_variant:
                item["quantity"] = qty
                updated = True
                break

    if not updated:
        raise ApiError("Cart item not found.", status_code=404, code="CART_ITEM_NOT_FOUND")

    db.carts.update_one(
        {"customer_id": user_id},
        {"$set": {"items": items, "updated_at": utcnow()}},
    )
    return get_customer_cart(user_id)


def remove_cart_item(user_id: ObjectId, product_ref: str, variant_name: str | None = None) -> dict[str, Any]:
    product = find_product_doc(product_ref)
    target_ids = {product_ref}
    if product:
        target_ids.add(str(product["_id"]))
        target_ids.add(product["slug"])

    db = get_db()
    cart_doc = db.carts.find_one({"customer_id": user_id})
    if not cart_doc:
        return get_customer_cart(user_id)

    variant_norm = str(variant_name or "").strip().lower()
    filtered = [
        item
        for item in cart_doc.get("items", [])
        if not (
            item["product_id"] in target_ids
            and (not variant_norm or item.get("variant_name", "").lower() == variant_norm)
        )
    ]

    db.carts.update_one(
        {"customer_id": user_id},
        {"$set": {"items": filtered, "updated_at": utcnow()}},
    )
    return get_customer_cart(user_id)


def serialize_order(doc: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(doc["_id"]),
        "orderId": doc["order_id"],
        "isDemoOrder": False,
        "isSampleData": False,
        "createdAt": format_iso(doc.get("created_at")),
        "updatedAt": format_iso(doc.get("updated_at")),
        "status": doc["order_status"],
        "paymentMethod": doc["payment_method"],
        "paymentStatus": doc["payment_status"],
        "upiHandle": doc.get("upi_handle"),
        "paymentStatusNote": doc["payment_status_note"],
        "customer": doc["customer_snapshot"],
        "shippingAddress": doc["shipping_address_snapshot"],
        "items": doc["items"],
        "pricing": {
            "subtotalInr": doc["subtotal_inr"],
            "discountInr": doc["discount_inr"],
            "shippingInr": doc["shipping_charges_inr"],
            "finalTotalInr": doc["total_amount_inr"],
            "appliedCouponCode": doc.get("applied_coupon_code"),
        },
        "timeline": [
            {
                "status": entry["status"],
                "note": entry["note"],
                "timestamp": format_iso(entry.get("timestamp")),
            }
            for entry in doc.get("timeline", [])
        ],
    }


def _generate_order_id() -> str:
    now = utcnow()
    suffix = secrets.token_hex(3).upper()
    return f"SVC-ORD-{now.strftime('%Y%m%d')}-{suffix}"


def _opt_session(session: Any) -> dict[str, Any]:
    return {"session": session} if session is not None else {}


def _rollback_stock(db: Any, decremented: list[tuple[ObjectId, int]]) -> None:
    now = utcnow()
    for prod_id, qty in decremented:
        db.products.update_one(
            {"_id": prod_id},
            {"$inc": {"stock_count": qty, "version": 1}, "$set": {"in_stock": True, "updated_at": now}},
        )


def _aggregate_checkout_quantities(
    requested_lines: list[tuple[dict[str, Any], dict[str, str], int]],
) -> list[tuple[dict[str, Any], int]]:
    """Aggregate stock deductions per distinct product ID so multi-variant orders deduct atomically."""
    by_id: dict[ObjectId, tuple[dict[str, Any], int]] = {}
    for product, _variant, qty in requested_lines:
        pid = product["_id"]
        if pid in by_id:
            existing_prod, prev_qty = by_id[pid]
            by_id[pid] = (existing_prod, prev_qty + qty)
        else:
            by_id[pid] = (product, qty)
    return list(by_id.values())


def _deduct_order_stock(
    db: Any,
    deduction_plan: list[tuple[dict[str, Any], int]],
    *,
    now: Any,
    session: Any = None,
) -> list[tuple[ObjectId, int]]:
    """Atomically deduct aggregated stock per product; roll back in non-TX mode on any shortage."""
    extra = _opt_session(session)
    decremented: list[tuple[ObjectId, int]] = []
    for product, total_qty in deduction_plan:
        updated_prod = db.products.find_one_and_update(
            {
                "_id": product["_id"],
                "in_stock": True,
                "stock_count": {"$gte": total_qty},
            },
            {
                "$inc": {"stock_count": -total_qty, "version": 1},
                "$set": {"updated_at": now},
            },
            return_document=ReturnDocument.AFTER,
            **extra,
        )
        if not updated_prod:
            if session is None:
                _rollback_stock(db, decremented)
            raise ApiError(
                f'Insufficient stock available for "{product["name"]}".',
                status_code=409,
                code="INSUFFICIENT_STOCK",
            )

        decremented.append((product["_id"], total_qty))
        if int(updated_prod.get("stock_count", 0)) <= 0:
            db.products.update_one(
                {"_id": product["_id"], "stock_count": {"$lte": 0}},
                {"$set": {"in_stock": False, "stock_count": 0}},
                **extra,
            )
    return decremented


def create_customer_order(
    user_doc: dict[str, Any],
    payload: dict[str, Any],
    idempotency_key: str | None = None,
) -> tuple[dict[str, Any], bool]:
    """
    Create a persisted order using authoritative backend pricing, atomic stock updates,
    shipping & line snapshots, and non-paid initial payment status.
    """
    db = get_db()
    user_id = user_doc["_id"]

    clean_idem = (idempotency_key or payload.get("idempotencyKey") or "").strip() or None
    if clean_idem:
        existing_order = db.orders.find_one(
            {"customer_id": user_id, "idempotency_key": clean_idem}
        )
        if existing_order:
            return serialize_order(existing_order), False

    # Validate customer details
    cust_in = payload.get("customer") if isinstance(payload.get("customer"), dict) else {}
    full_name = str(cust_in.get("fullName") or user_doc["full_name"]).strip()
    email = str(cust_in.get("email") or user_doc["email"]).strip().lower()
    phone = str(cust_in.get("phone") or user_doc["phone"]).strip()

    field_errors: dict[str, str] = {}
    if err := validate_full_name(full_name):
        field_errors["fullName"] = err
    if err := validate_email_value(email):
        field_errors["email"] = err
    if err := validate_phone_number(phone):
        field_errors["phone"] = err

    addr_in = payload.get("shippingAddress") if isinstance(payload.get("shippingAddress"), dict) else {}
    addr_payload = {
        **addr_in,
        "recipientName": addr_in.get("recipientName") or full_name,
        "phone": addr_in.get("phone") or phone,
    }
    cleaned_addr, addr_errors = validate_address_payload(addr_payload, require_label=False)
    field_errors.update(addr_errors)

    payment_method = str(payload.get("paymentMethod") or "").strip().lower()
    if payment_method not in ALLOWED_PAYMENT_METHODS:
        field_errors["paymentMethod"] = "Select a valid payment method (upi, card, or cod)."

    upi_handle: str | None = None
    if payment_method == "upi":
        upi_handle = str(payload.get("upiHandle") or "").strip()
        if err := validate_upi_handle(upi_handle):
            field_errors["upiHandle"] = err

    if field_errors:
        raise ApiError(
            "Please review the highlighted checkout fields.",
            status_code=422,
            field_errors=field_errors,
            code="VALIDATION_ERROR",
        )

    # Resolve items from payload or persisted customer cart
    raw_items_in = payload.get("items")
    ordered_from_cart = False
    if raw_items_in is None:
        cart_doc = db.carts.find_one({"customer_id": user_id})
        raw_items_in = cart_doc.get("items", []) if cart_doc else []
        ordered_from_cart = True

    if not isinstance(raw_items_in, list) or len(raw_items_in) == 0:
        raise ApiError("Cannot place an order with an empty cart.", status_code=422, code="EMPTY_CART")

    # Resolve requested items against live DB inventory
    requested_lines: list[tuple[dict[str, Any], dict[str, str], int]] = []
    for entry in raw_items_in:
        if not isinstance(entry, dict):
            raise ApiError("Invalid order item entry.", status_code=422)
        prod_ref = str(entry.get("productId") or entry.get("product_id") or entry.get("slug") or "")
        qty = _parse_positive_int(entry.get("quantity"))
        product = find_product_doc(prod_ref)
        if not product:
            raise ApiError("One or more requested eyewear items no longer exist.", status_code=404)
        variant = _resolve_variant(
            product,
            entry.get("variantName") or entry.get("variant_name") or (
                entry.get("variant", {}).get("name") if isinstance(entry.get("variant"), dict) else None
            ),
            entry.get("variantHex") or entry.get("variant_hex"),
        )
        requested_lines.append((product, variant, qty))

    # Build pricing & line snapshots BEFORE mutating inventory so invalid coupons never touch stock.
    snapshot_items: list[dict[str, Any]] = []
    for product, variant, qty in requested_lines:
        unit_price = _effective_product_price(product)
        images = product.get("images") or []
        snapshot_items.append(
            {
                "productId": str(product["_id"]),
                "slug": product["slug"],
                "name": product["name"],
                "category": product["category"],
                "variantName": variant["name"],
                "variantHex": variant["hex"],
                "unitPriceInr": unit_price,
                "quantity": qty,
                "lineTotalInr": unit_price * qty,
                "image": images[0] if images else "",
            }
        )

    coupon_code = str(payload.get("couponCode") or "")
    pricing, coupon_error = calculate_pricing_snapshot(snapshot_items, coupon_code)
    if coupon_error:
        raise ApiError(
            coupon_error,
            status_code=422,
            field_errors={"couponCode": coupon_error},
            code="INVALID_COUPON",
        )

    # Never mark online methods as paid without verified payment gateway callback.
    payment_status = "unpaid_cod" if payment_method == "cod" else "pending"
    payment_note = (
        "Cash on Delivery order recorded. Payment is due upon physical delivery."
        if payment_method == "cod"
        else "Order recorded cleanly; payment remains pending until verified gateway confirmation."
    )

    now = utcnow()
    order_template: dict[str, Any] = {
        "order_id": _generate_order_id(),
        "customer_id": user_id,
        "customer_snapshot": {
            "fullName": full_name,
            "email": email,
            "phone": phone,
        },
        "shipping_address_snapshot": {
            "houseFlat": cleaned_addr["house_flat"],
            "streetArea": cleaned_addr["street_area"],
            "city": cleaned_addr["city"],
            "state": cleaned_addr["state"],
            "pincode": cleaned_addr["pincode"],
            "landmark": cleaned_addr["landmark"],
        },
        "items": snapshot_items,
        "subtotal_inr": pricing["subtotalInr"],
        "discount_inr": pricing["discountInr"],
        "shipping_charges_inr": pricing["shippingInr"],
        "applied_coupon_code": pricing["appliedCouponCode"],
        "total_amount_inr": pricing["finalTotalInr"],
        "payment_method": payment_method,
        "upi_handle": upi_handle,
        "payment_status": payment_status,
        "payment_status_note": payment_note,
        "order_status": "Pending",
        "version": 1,
        "stock_restored": False,
        "timeline": [
            {
                "status": "Pending",
                "note": "Order received and inventory reserved.",
                "timestamp": now,
            }
        ],
        "created_at": now,
        "updated_at": now,
    }
    if clean_idem:
        order_template["idempotency_key"] = clean_idem

    deduction_plan = _aggregate_checkout_quantities(requested_lines)
    mongo_client = current_app.extensions.get("mongo_client") if has_app_context() else None

    if supports_transactions(mongo_client):
        def _tx_place_order(session: Any) -> tuple[dict[str, Any], bool]:
            if clean_idem:
                existing_tx = db.orders.find_one(
                    {"customer_id": user_id, "idempotency_key": clean_idem},
                    session=session,
                )
                if existing_tx:
                    return serialize_order(existing_tx), False

            _deduct_order_stock(db, deduction_plan, now=now, session=session)
            tx_doc = dict(order_template)
            try:
                res = db.orders.insert_one(tx_doc, session=session)
                tx_doc["_id"] = res.inserted_id
            except DuplicateKeyError:
                if clean_idem:
                    winner = db.orders.find_one(
                        {"customer_id": user_id, "idempotency_key": clean_idem},
                        session=session,
                    )
                    if winner:
                        return serialize_order(winner), False
                raise

            if ordered_from_cart:
                db.carts.update_one(
                    {"customer_id": user_id},
                    {"$set": {"items": [], "coupon_code": "", "updated_at": now}},
                    session=session,
                )
            return serialize_order(tx_doc), True

        try:
            return run_mongo_transaction(mongo_client, _tx_place_order)
        except Exception as exc:
            if not is_unsupported_transaction_error(exc):
                raise

    # Atomic conditional deduction + explicit rollback fallback (standalone MongoDB / mongomock)
    decremented = _deduct_order_stock(db, deduction_plan, now=now)
    order_doc = dict(order_template)

    try:
        res = db.orders.insert_one(order_doc)
        order_doc["_id"] = res.inserted_id
    except DuplicateKeyError:
        _rollback_stock(db, decremented)
        if clean_idem:
            winner = db.orders.find_one({"customer_id": user_id, "idempotency_key": clean_idem})
            if winner:
                return serialize_order(winner), False
        raise
    except Exception:
        _rollback_stock(db, decremented)
        raise

    if ordered_from_cart:
        db.carts.update_one(
            {"customer_id": user_id},
            {"$set": {"items": [], "coupon_code": "", "updated_at": now}},
        )

    return serialize_order(order_doc), True


def list_customer_orders(user_id: ObjectId) -> list[dict[str, Any]]:
    db = get_db()
    docs = list(db.orders.find({"customer_id": user_id}))
    docs.sort(key=lambda d: format_iso(d.get("created_at")) or "", reverse=True)
    return [serialize_order(doc) for doc in docs]


def get_customer_order(user_id: ObjectId, order_identifier: str) -> dict[str, Any]:
    db = get_db()
    cleaned = str(order_identifier or "").strip()
    query: dict[str, Any] = {"customer_id": user_id}
    if ObjectId.is_valid(cleaned):
        query["$or"] = [{"_id": ObjectId(cleaned)}, {"order_id": cleaned}]
    else:
        query["order_id"] = cleaned

    doc = db.orders.find_one(query)
    if not doc:
        raise ApiError("Order not found.", status_code=404, code="ORDER_NOT_FOUND")
    return serialize_order(doc)
