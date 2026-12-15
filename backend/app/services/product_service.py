from __future__ import annotations

import math
import re
from typing import Any

from bson import ObjectId
from flask import current_app, has_app_context
from pymongo import ReturnDocument

from ..extensions import get_db
from ..utils import (
    ALLOWED_CATEGORIES,
    ALLOWED_COLLECTION_TAGS,
    ALLOWED_FRAME_TYPES,
    ApiError,
    sanitize_regex_search,
    validate_product_image_url,
)
from ..utils.responses import format_iso, utcnow

PRICE_RANGES = {
    "under-3500": (None, 3499),
    "3500-4999": (3500, 4999),
    "5000-plus": (5000, None),
}


CATEGORY_SYNONYMS: dict[str, tuple[str, ...]] = {
    "eyeglasses": ("eyeglasses", "eyeglass", "optical"),
    "sunglasses": ("sunglasses", "sunglass", "sunwear"),
    "premium-glasses": (
        "premium-glasses",
        "premium glasses",
        "premium_glasses",
        "premium",
    ),
}
HIDDEN_STATUS_VALUES = frozenset({"archived", "deleted", "inactive", "hidden", "draft"})
ALLOWED_PRODUCT_STATUSES = frozenset({"active", "archived"})


def _normalize_category_value(raw: Any) -> str:
    cleaned = str(raw or "").strip().lower()
    for canonical, variants in CATEGORY_SYNONYMS.items():
        if cleaned in variants:
            return canonical
    return cleaned


def _is_product_visible(doc: dict[str, Any]) -> bool:
    raw_status = str(doc.get("status") or "").strip().lower()
    if raw_status and raw_status in HIDDEN_STATUS_VALUES:
        return False
    if doc.get("visible") is False or doc.get("is_active") is False:
        return False
    return True


def serialize_product(doc: dict[str, Any]) -> dict[str, Any]:
    """Serialize a MongoDB product document to match frontend Product contracts."""
    raw_stock = doc.get("stock_count", doc.get("stockCount", 0))
    try:
        stock_count = max(0, int(raw_stock or 0))
    except (TypeError, ValueError):
        stock_count = 0

    raw_price = doc.get("price_inr", doc.get("priceInr", doc.get("price", 0)))
    try:
        price_inr = int(raw_price)
    except (TypeError, ValueError):
        price_inr = 0

    raw_disc = doc.get("discount_price_inr", doc.get("discountPriceInr"))
    discount_price_inr: int | None = None
    if raw_disc is not None:
        try:
            discount_price_inr = int(raw_disc)
        except (TypeError, ValueError):
            discount_price_inr = None

    raw_in_stock = doc.get("in_stock", doc.get("inStock"))
    in_stock = (bool(raw_in_stock) if raw_in_stock is not None else True) and stock_count > 0

    category = _normalize_category_value(doc.get("category"))
    collection_tag = str(
        doc.get("collection_tag", doc.get("collectionTag")) or "classic"
    ).strip().lower()
    frame_type = str(
        doc.get("frame_type", doc.get("frameType")) or "full-rim"
    ).strip().lower()
    raw_status = str(doc.get("status") or "active").strip().lower()
    status = raw_status if raw_status else "active"
    is_demo = bool(doc.get("is_demo", doc.get("isDemo", False)))

    return {
        "id": str(doc["_id"]),
        "slug": str(doc.get("slug") or doc["_id"]),
        "name": str(doc.get("name") or "Eyewear Frame"),
        "category": category,
        "collectionTag": collection_tag,
        "frameType": frame_type,
        "priceInr": price_inr,
        "discountPriceInr": discount_price_inr,
        "stockCount": stock_count,
        "inStock": in_stock,
        "status": status,
        "isDemo": is_demo,
        "version": int(doc.get("version", 1)),
        "featured": bool(doc.get("featured", False)),
        "isNewArrival": bool(doc.get("is_new_arrival", doc.get("isNewArrival", False))),
        "frameMaterial": doc.get("frame_material", doc.get("frameMaterial")) or None,
        "specifications": doc.get("specifications") or [],
        "shortDescription": str(doc.get("short_description", doc.get("shortDescription", "")) or ""),
        "description": str(doc.get("description") or ""),
        "images": doc.get("images") or [],
        "alt": str(doc.get("alt") or doc.get("name") or "Eyewear Frame"),
        "variants": doc.get("variants") or [{"name": "Standard", "hex": "#101B2D"}],
        "createdAt": format_iso(doc.get("created_at", doc.get("createdAt"))) or "",
        "updatedAt": format_iso(doc.get("updated_at", doc.get("updatedAt"))),
    }


def find_product_doc(identifier: str) -> dict[str, Any] | None:
    """Resolve a product cleanly by MongoDB ObjectId or slug."""
    db = get_db()
    cleaned = str(identifier or "").strip()
    if not cleaned:
        return None
    if ObjectId.is_valid(cleaned):
        found = db.products.find_one({"_id": ObjectId(cleaned)})
        if found:
            return found
    return db.products.find_one({"slug": cleaned.lower()})


def _slugify(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", raw.strip().lower()).strip("-")
    return slug or "eyewear-frame"


def _validate_product_payload(
    payload: dict[str, Any],
    *,
    partial: bool = False,
) -> dict[str, Any]:
    errors: dict[str, str] = {}
    updates: dict[str, Any] = {}

    if not partial or "name" in payload:
        name = str(payload.get("name") or "").strip()
        if len(name) < 2:
            errors["name"] = "Product name must be at least 2 characters."
        else:
            updates["name"] = name

    if not partial or "slug" in payload or ("name" in payload and not partial):
        raw_slug = payload.get("slug") or updates.get("name") or ""
        slug = _slugify(str(raw_slug))
        if len(slug) < 2:
            errors["slug"] = "A valid URL slug is required."
        else:
            updates["slug"] = slug

    if not partial or "category" in payload:
        category = _normalize_category_value(payload.get("category"))
        if category not in ALLOWED_CATEGORIES:
            errors["category"] = "Category must be 'eyeglasses', 'sunglasses', or 'premium-glasses'."
        else:
            updates["category"] = category

    if "collectionTag" in payload or not partial:
        tag = str(payload.get("collectionTag") or "classic").strip().lower()
        if tag not in ALLOWED_COLLECTION_TAGS:
            errors["collectionTag"] = "Invalid collection tag."
        else:
            updates["collection_tag"] = tag

    if "frameType" in payload or not partial:
        frame_type = str(payload.get("frameType") or "full-rim").strip().lower()
        if frame_type not in ALLOWED_FRAME_TYPES:
            errors["frameType"] = "Invalid frame type."
        else:
            updates["frame_type"] = frame_type

    if not partial or "priceInr" in payload or "price" in payload:
        raw_price = payload.get("priceInr", payload.get("price"))
        try:
            price = int(raw_price)
            if price <= 0:
                raise ValueError
            updates["price_inr"] = price
        except (TypeError, ValueError):
            errors["priceInr"] = "Price must be a positive whole number."

    if "discountPriceInr" in payload:
        raw_disc = payload.get("discountPriceInr")
        if raw_disc in (None, ""):
            updates["discount_price_inr"] = None
        else:
            try:
                disc = int(raw_disc)
                base_price = updates.get("price_inr")
                if disc <= 0 or (base_price is not None and disc >= base_price):
                    errors["discountPriceInr"] = (
                        "Discount price must be positive and below regular price."
                    )
                else:
                    updates["discount_price_inr"] = disc
            except (TypeError, ValueError):
                errors["discountPriceInr"] = "Discount price must be a whole number."

    if not partial or "stockCount" in payload or "stockQuantity" in payload:
        raw_stock = payload.get("stockCount", payload.get("stockQuantity", 0))
        try:
            stock_count = int(raw_stock)
            if stock_count < 0:
                raise ValueError
            updates["stock_count"] = stock_count
        except (TypeError, ValueError):
            errors["stockCount"] = "Stock quantity must be zero or greater."

    if "inStock" in payload:
        in_stock = bool(payload["inStock"])
        stock_val = updates.get("stock_count")
        updates["in_stock"] = in_stock and (stock_val is None or stock_val > 0)
    elif "stock_count" in updates:
        updates["in_stock"] = updates["stock_count"] > 0

    if not partial or "description" in payload:
        desc = str(payload.get("description") or "").strip()
        if len(desc) < 10:
            errors["description"] = "Description must be at least 10 characters."
        else:
            updates["description"] = desc

    if "shortDescription" in payload or not partial:
        short_desc = str(payload.get("shortDescription") or updates.get("description", "")[:140]).strip()
        updates["short_description"] = short_desc

    if "images" in payload or not partial:
        raw_images = payload.get("images")
        allow_http = False
        max_data_bytes = 524288
        max_images = 8
        if has_app_context():
            cfg = current_app.config
            env_is_prod = str(cfg.get("FLASK_ENV", "")).strip().lower() == "production"
            allow_http = bool(cfg.get("ALLOW_HTTP_IMAGE_URLS", False)) and not env_is_prod
            max_data_bytes = int(cfg.get("MAX_IMAGE_DATA_URL_BYTES", 524288))
            max_images = int(cfg.get("MAX_PRODUCT_IMAGES", 8))

        if not isinstance(raw_images, list) or len(raw_images) == 0:
            errors["images"] = "At least one product image is required."
        elif len(raw_images) > max_images:
            errors["images"] = f"At most {max_images} product images are permitted."
        else:
            cleaned_images: list[str] = []
            for img in raw_images:
                img_err = validate_product_image_url(
                    img,
                    allow_http=allow_http,
                    max_data_bytes=max_data_bytes,
                )
                if img_err:
                    errors["images"] = img_err
                    break
                cleaned_images.append(img.strip())
            if "images" not in errors:
                updates["images"] = cleaned_images

    if "variants" in payload or not partial:
        raw_variants = payload.get("variants") or [{"name": "Classic Finish", "hex": "#101B2D"}]
        cleaned_variants: list[dict[str, str]] = []
        if not isinstance(raw_variants, list) or len(raw_variants) == 0:
            errors["variants"] = "At least one frame colour variant is required."
        else:
            for v in raw_variants:
                if (
                    isinstance(v, dict)
                    and isinstance(v.get("name"), str)
                    and v["name"].strip()
                    and isinstance(v.get("hex"), str)
                    and re.match(r"^#[0-9a-fA-F]{3,8}$", v["hex"].strip())
                ):
                    cleaned_variants.append({"name": v["name"].strip(), "hex": v["hex"].strip()})
                else:
                    errors["variants"] = "Each colour variant requires a name and valid hex colour."
                    break
            if "variants" not in errors:
                updates["variants"] = cleaned_variants

    if "frameMaterial" in payload:
        mat = str(payload.get("frameMaterial") or "").strip()
        updates["frame_material"] = mat or None

    if "specifications" in payload:
        raw_specs = payload.get("specifications") or []
        cleaned_specs: list[dict[str, str]] = []
        if not isinstance(raw_specs, list):
            errors["specifications"] = "Specifications must be a list of label/value pairs."
        else:
            for item in raw_specs:
                if (
                    isinstance(item, dict)
                    and isinstance(item.get("label"), str)
                    and isinstance(item.get("value"), str)
                    and item["label"].strip()
                    and item["value"].strip()
                ):
                    cleaned_specs.append(
                        {"label": item["label"].strip(), "value": item["value"].strip()}
                    )
                else:
                    errors["specifications"] = "Each specification must have label and value strings."
                    break
            if "specifications" not in errors:
                updates["specifications"] = cleaned_specs

    if "featured" in payload:
        updates["featured"] = bool(payload["featured"])
    if "isNewArrival" in payload:
        updates["is_new_arrival"] = bool(payload["isNewArrival"])
    if "status" in payload:
        status_val = str(payload.get("status") or "").strip().lower()
        if status_val not in ALLOWED_PRODUCT_STATUSES:
            errors["status"] = "Status must be 'active' or 'archived'."
        else:
            updates["status"] = status_val
            if status_val == "archived":
                updates["featured"] = False
    if "isDemo" in payload:
        updates["is_demo"] = bool(payload["isDemo"])
    if "alt" in payload:
        updates["alt"] = str(payload.get("alt") or "").strip() or updates.get("name", "Eyewear")

    if errors:
        raise ApiError(
            "Invalid product payload.",
            status_code=422,
            field_errors=errors,
            code="VALIDATION_ERROR",
        )
    return updates


def list_products(
    args: dict[str, Any],
    *,
    include_archived: bool = False,
) -> dict[str, Any]:
    """Query, search, filter, sort, and paginate eyewear products."""
    db = get_db()
    query: dict[str, Any] = {}

    search_escaped = sanitize_regex_search(args.get("search") or args.get("q"))
    if search_escaped:
        regex = {"$regex": search_escaped, "$options": "i"}
        query["$or"] = [
            {"name": regex},
            {"short_description": regex},
            {"frame_material": regex},
        ]

    raw_category = _normalize_category_value(args.get("category"))
    if raw_category and raw_category != "all":
        if raw_category not in ALLOWED_CATEGORIES:
            raise ApiError("Invalid category filter.", status_code=400, code="INVALID_FILTER")
        variants = CATEGORY_SYNONYMS.get(raw_category, (raw_category,))
        pattern = "|".join(re.escape(v) for v in variants)
        query["category"] = {"$regex": rf"^\s*(?:{pattern})\s*$", "$options": "i"}

    frame_type = str(args.get("frameType") or "").strip().lower()
    if frame_type and frame_type != "all":
        if frame_type not in ALLOWED_FRAME_TYPES:
            raise ApiError("Invalid frame type filter.", status_code=400, code="INVALID_FILTER")
        query["frame_type"] = {"$regex": rf"^\s*{re.escape(frame_type)}\s*$", "$options": "i"}

    in_stock_raw = str(args.get("inStockOnly") or args.get("inStock") or "").strip().lower()
    if in_stock_raw in {"1", "true", "yes"}:
        query["$and"] = query.get("$and", []) + [
            {"$or": [{"in_stock": True}, {"in_stock": {"$exists": False}}]},
            {"stock_count": {"$gt": 0}},
        ]

    featured_raw = str(args.get("featured") or "").strip().lower()
    if featured_raw in {"1", "true", "yes"}:
        query["featured"] = True

    min_price: int | None = None
    max_price: int | None = None
    price_range = str(args.get("priceRange") or "").strip().lower()
    if price_range and price_range != "all":
        if price_range not in PRICE_RANGES:
            raise ApiError("Invalid price range filter.", status_code=400, code="INVALID_FILTER")
        min_price, max_price = PRICE_RANGES[price_range]

    for bound_key, target in (("minPrice", "min"), ("maxPrice", "max")):
        raw_val = args.get(bound_key)
        if raw_val not in (None, ""):
            try:
                parsed = int(str(raw_val))
                if target == "min":
                    min_price = parsed
                else:
                    max_price = parsed
            except ValueError as exc:
                raise ApiError(f"Invalid {bound_key}.", status_code=400, code="INVALID_FILTER") from exc

    status_filter = str(args.get("status") or "").strip().lower()
    if include_archived:
        if status_filter == "archived":
            all_matching = [doc for doc in db.products.find(query) if not _is_product_visible(doc)]
        elif status_filter == "active":
            all_matching = [doc for doc in db.products.find(query) if _is_product_visible(doc)]
        else:
            all_matching = list(db.products.find(query))
    else:
        all_matching = [doc for doc in db.products.find(query) if _is_product_visible(doc)]

    def _effective_price(doc: dict[str, Any]) -> int:
        disc = doc.get("discount_price_inr", doc.get("discountPriceInr"))
        if disc is not None:
            return int(disc)
        return int(doc.get("price_inr", doc.get("priceInr", doc.get("price", 0))))

    if min_price is not None or max_price is not None:
        filtered: list[dict[str, Any]] = []
        for doc in all_matching:
            eff = _effective_price(doc)
            if min_price is not None and eff < min_price:
                continue
            if max_price is not None and eff > max_price:
                continue
            filtered.append(doc)
        all_matching = filtered

    sort_by = str(args.get("sortBy") or "newest").strip().lower()
    if sort_by == "price-asc":
        all_matching.sort(key=lambda d: (_effective_price(d), str(d.get("name", ""))))
    elif sort_by == "price-desc":
        all_matching.sort(key=lambda d: (-_effective_price(d), str(d.get("name", ""))))
    else:
        all_matching.sort(
            key=lambda d: format_iso(d.get("created_at")) or "",
            reverse=True,
        )

    try:
        page = max(1, int(args.get("page") or 1))
    except ValueError:
        page = 1
    try:
        limit = min(50, max(1, int(args.get("limit") or 24)))
    except ValueError:
        limit = 24

    total = len(all_matching)
    total_pages = max(1, math.ceil(total / limit)) if total else 1
    start = (page - 1) * limit
    page_items = [serialize_product(doc) for doc in all_matching[start : start + limit]]

    return {
        "products": page_items,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "totalPages": total_pages,
        },
    }


def get_product_detail(identifier: str, *, include_archived: bool = False) -> dict[str, Any]:
    doc = find_product_doc(identifier)
    if not doc or (not include_archived and not _is_product_visible(doc)):
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")
    return serialize_product(doc)


def create_product(payload: dict[str, Any]) -> dict[str, Any]:
    data = _validate_product_payload(payload, partial=False)
    db = get_db()
    if db.products.find_one({"slug": data["slug"]}):
        raise ApiError(
            "A product with this slug already exists.",
            status_code=409,
            field_errors={"slug": "Slug is already in use."},
            code="DUPLICATE_SLUG",
        )

    now = utcnow()
    doc = {
        "name": data["name"],
        "slug": data["slug"],
        "category": data["category"],
        "collection_tag": data.get("collection_tag", "classic"),
        "frame_type": data.get("frame_type", "full-rim"),
        "price_inr": data["price_inr"],
        "discount_price_inr": data.get("discount_price_inr"),
        "stock_count": data.get("stock_count", 0),
        "in_stock": data.get("in_stock", data.get("stock_count", 0) > 0),
        "version": 1,
        "featured": bool(data.get("featured", False)),
        "is_new_arrival": bool(data.get("is_new_arrival", True)),
        "status": data.get("status", "active"),
        "is_demo": bool(data.get("is_demo", False)),
        "frame_material": data.get("frame_material"),
        "specifications": data.get("specifications", []),
        "short_description": data.get("short_description", ""),
        "description": data["description"],
        "images": data["images"],
        "alt": data.get("alt") or data["name"],
        "variants": data["variants"],
        "created_at": now,
        "updated_at": now,
    }
    res = db.products.insert_one(doc)
    doc["_id"] = res.inserted_id
    return serialize_product(doc)


def _parse_concurrency_guards(
    payload: dict[str, Any],
) -> tuple[int | None, int | None, int | None]:
    """Parse optional optimistic concurrency guards and atomic stock delta safely."""
    errors: dict[str, str] = {}
    expected_version: int | None = None
    expected_stock: int | None = None
    stock_delta: int | None = None

    if payload.get("expectedVersion") is not None:
        raw_ver = payload.get("expectedVersion")
        try:
            if isinstance(raw_ver, bool):
                raise ValueError
            expected_version = int(raw_ver)
            if expected_version < 1:
                raise ValueError
        except (TypeError, ValueError):
            errors["expectedVersion"] = "Expected version must be a positive integer."

    if payload.get("expectedStockCount") is not None:
        raw_exp_stock = payload.get("expectedStockCount")
        try:
            if isinstance(raw_exp_stock, bool):
                raise ValueError
            expected_stock = int(raw_exp_stock)
            if expected_stock < 0:
                raise ValueError
        except (TypeError, ValueError):
            errors["expectedStockCount"] = "Expected stock count must be zero or greater."

    if payload.get("stockDelta") is not None:
        if "stockCount" in payload or "stockQuantity" in payload:
            errors["stockDelta"] = "Supply either stockCount or stockDelta, not both."
        else:
            raw_delta = payload.get("stockDelta")
            try:
                if isinstance(raw_delta, bool):
                    raise ValueError
                stock_delta = int(raw_delta)
            except (TypeError, ValueError):
                errors["stockDelta"] = "Stock adjustment delta must be a whole integer."

    if errors:
        raise ApiError(
            "Invalid inventory update parameters.",
            status_code=422,
            field_errors=errors,
            code="VALIDATION_ERROR",
        )
    return expected_version, expected_stock, stock_delta


def update_product(identifier: str, payload: dict[str, Any]) -> dict[str, Any]:
    existing = find_product_doc(identifier)
    if not existing:
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")

    expected_version, expected_stock, stock_delta = _parse_concurrency_guards(payload)
    updates = _validate_product_payload(payload, partial=True)
    if not updates and stock_delta is None:
        raise ApiError("No valid product fields supplied for update.", status_code=400)

    effective_base_price = updates.get("price_inr", existing["price_inr"])
    effective_disc = updates.get("discount_price_inr", existing.get("discount_price_inr"))
    if effective_disc is not None and effective_disc >= effective_base_price:
        raise ApiError(
            "Discount price must remain strictly lower than regular price.",
            status_code=422,
            field_errors={"discountPriceInr": "Must be below regular price."},
            code="VALIDATION_ERROR",
        )

    db = get_db()
    if "slug" in updates and updates["slug"] != existing["slug"]:
        if db.products.find_one({"slug": updates["slug"], "_id": {"$ne": existing["_id"]}}):
            raise ApiError("Slug already in use.", status_code=409, code="DUPLICATE_SLUG")

    filter_clauses: list[dict[str, Any]] = [{"_id": existing["_id"]}]
    if expected_version is not None:
        if expected_version == 1:
            filter_clauses.append({"$or": [{"version": 1}, {"version": {"$exists": False}}]})
        else:
            filter_clauses.append({"version": expected_version})
    if expected_stock is not None:
        filter_clauses.append({"stock_count": expected_stock})
    if stock_delta is not None and stock_delta < 0:
        filter_clauses.append({"stock_count": {"$gte": abs(stock_delta)}})

    cas_filter: dict[str, Any] = (
        filter_clauses[0] if len(filter_clauses) == 1 else {"$and": filter_clauses}
    )

    updates["updated_at"] = utcnow()
    inc_ops: dict[str, int] = {"version": 1}
    if stock_delta is not None:
        inc_ops["stock_count"] = stock_delta

    updated_doc = db.products.find_one_and_update(
        cas_filter,
        {"$set": updates, "$inc": inc_ops},
        return_document=ReturnDocument.AFTER,
    )
    if updated_doc is None:
        latest = db.products.find_one({"_id": existing["_id"]})
        if not latest:
            raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")
        if (
            stock_delta is not None
            and stock_delta < 0
            and int(latest.get("stock_count", 0)) < abs(stock_delta)
        ):
            raise ApiError(
                f'Insufficient stock available for "{latest["name"]}".',
                status_code=409,
                code="INSUFFICIENT_STOCK",
            )
        raise ApiError(
            "Product inventory changed concurrently (e.g. a customer order or another admin update). "
            "Refresh and verify the latest stock before retrying.",
            status_code=409,
            code="CONCURRENT_STOCK_MODIFICATION",
        )

    if stock_delta is not None:
        new_stock = int(updated_doc.get("stock_count", 0))
        if new_stock <= 0:
            db.products.update_one(
                {"_id": existing["_id"], "stock_count": {"$lte": 0}},
                {"$set": {"in_stock": False, "stock_count": 0}},
            )
        elif updates.get("in_stock") is not False:
            db.products.update_one(
                {"_id": existing["_id"], "stock_count": {"$gt": 0}},
                {"$set": {"in_stock": True}},
            )
        refreshed = db.products.find_one({"_id": existing["_id"]})
        assert refreshed is not None
        return serialize_product(refreshed)

    return serialize_product(updated_doc)


def delete_product(identifier: str) -> None:
    existing = find_product_doc(identifier)
    if not existing:
        raise ApiError("Product not found.", status_code=404, code="PRODUCT_NOT_FOUND")
    db = get_db()
    db.products.delete_one({"_id": existing["_id"]})
