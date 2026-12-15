from __future__ import annotations

from typing import Any

from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database


def ensure_indexes(db: Database[Any]) -> None:
    """Create idempotent MongoDB collection indexes across all Stage 8 entities."""
    # Users: enforce unique lowercase emails, optional Google subject identity, and role/status filtering
    db.users.create_index([("email", ASCENDING)], unique=True, name="uq_users_email")
    db.users.create_index(
        [("google_sub", ASCENDING)],
        unique=True,
        partialFilterExpression={"google_sub": {"$type": "string"}},
        name="uq_users_google_sub",
    )
    db.users.create_index([("role", ASCENDING), ("status", ASCENDING)], name="idx_users_role_status")

    # Products: unique slug + catalog query indexes
    db.products.create_index([("slug", ASCENDING)], unique=True, name="uq_products_slug")
    db.products.create_index(
        [("category", ASCENDING), ("in_stock", ASCENDING), ("price_inr", ASCENDING)],
        name="idx_products_filter",
    )
    db.products.create_index([("featured", DESCENDING), ("created_at", DESCENDING)], name="idx_products_featured")
    db.products.create_index([("name", ASCENDING)], name="idx_products_name")

    # Orders: unique business order ID, customer history, admin triage, idempotency key
    db.orders.create_index([("order_id", ASCENDING)], unique=True, name="uq_orders_order_id")
    db.orders.create_index(
        [("customer_id", ASCENDING), ("created_at", DESCENDING)],
        name="idx_orders_customer_created",
    )
    db.orders.create_index(
        [("order_status", ASCENDING), ("created_at", DESCENDING)],
        name="idx_orders_status_created",
    )
    # Upgrade legacy compound sparse idempotency index to string-only partial index
    existing_idem_idx = db.orders.index_information().get("uq_orders_customer_idempotency")
    if existing_idem_idx and not existing_idem_idx.get("partialFilterExpression"):
        db.orders.drop_index("uq_orders_customer_idempotency")
    db.orders.create_index(
        [("customer_id", ASCENDING), ("idempotency_key", ASCENDING)],
        unique=True,
        partialFilterExpression={"idempotency_key": {"$type": "string"}},
        name="uq_orders_customer_idempotency",
    )

    # Addresses: scoped per customer and default address lookups
    db.addresses.create_index([("customer_id", ASCENDING)], name="idx_addresses_customer")
    db.addresses.create_index(
        [("customer_id", ASCENDING), ("is_default", DESCENDING)],
        name="idx_addresses_customer_default",
    )

    # Wishlist & Cart: one document per authenticated customer
    db.wishlists.create_index([("customer_id", ASCENDING)], unique=True, name="uq_wishlists_customer")
    db.carts.create_index([("customer_id", ASCENDING)], unique=True, name="uq_carts_customer")

    # Auth sessions, token revocation & password resets with TTL expiry
    db.refresh_tokens.create_index([("token_id", ASCENDING)], unique=True, name="uq_refresh_token_id")
    db.refresh_tokens.create_index([("user_id", ASCENDING)], name="idx_refresh_user")
    db.refresh_tokens.create_index(
        [("expires_at", ASCENDING)],
        expireAfterSeconds=0,
        name="ttl_refresh_tokens",
    )

    db.revoked_tokens.create_index([("jti", ASCENDING)], unique=True, name="uq_revoked_jti")
    db.revoked_tokens.create_index(
        [("expires_at", ASCENDING)],
        expireAfterSeconds=0,
        name="ttl_revoked_tokens",
    )

    db.password_resets.create_index([("token_hash", ASCENDING)], unique=True, name="uq_reset_token_hash")
    db.password_resets.create_index([("user_id", ASCENDING)], name="idx_reset_user")
    db.password_resets.create_index(
        [("expires_at", ASCENDING)],
        expireAfterSeconds=0,
        name="ttl_password_resets",
    )
