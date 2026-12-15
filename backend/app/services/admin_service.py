from __future__ import annotations

import secrets
import time
from collections.abc import Callable
from datetime import datetime, timedelta, timezone
from typing import Any

from bson import ObjectId
from flask import current_app, has_app_context
from pymongo import ReturnDocument

from ..extensions import get_db
from ..utils import (
    ALLOWED_ORDER_STATUSES,
    ORDER_STATUS_TRANSITIONS,
    TERMINAL_ORDER_STATUSES,
    ApiError,
    is_unsupported_transaction_error,
    run_mongo_transaction,
    supports_transactions,
)
from ..utils.responses import format_iso, utcnow
from .auth_service import serialize_public_user
from .commerce_service import serialize_order
from .product_service import _is_product_visible, serialize_product

DEFAULT_STOCK_RESTORATION_LEASE_SECONDS = 30
MAX_RESTORING_POLL_STEPS = 40
RESTORING_POLL_SLEEP_SECONDS = 0.01
ACTIVE_RESTORATION_STATES = frozenset({"restoring", "rolling_back"})


class _LostRestorationLeaseError(Exception):
    """Raised when a worker detects its cancellation lease expired or moved to a newer owner."""


def _new_lease_owner() -> str:
    return f"lease-{secrets.token_hex(8)}"


def _fenced_lease_filter(
    order_oid: ObjectId,
    *,
    tx_id: str,
    lease_owner: str,
    fencing_token: int,
    state: str = "restoring",
    require_unexpired_now: datetime | None = None,
) -> dict[str, Any]:
    filt: dict[str, Any] = {
        "_id": order_oid,
        "order_status": "Cancelled",
        "stock_restoration_state": state,
        "stock_restored_transition_id": tx_id,
        "stock_restoration_lease_owner": lease_owner,
        "stock_restoration_fencing_token": fencing_token,
    }
    if require_unexpired_now is not None:
        filt["stock_restoration_lease_expires_at"] = {"$gt": require_unexpired_now}
    return filt


def _has_active_lease(
    db: Any,
    order_oid: ObjectId,
    *,
    tx_id: str,
    lease_owner: str,
    fencing_token: int,
    now: datetime | None = None,
) -> bool:
    check_now = now or utcnow()
    found = db.orders.find_one(
        _fenced_lease_filter(
            order_oid,
            tx_id=tx_id,
            lease_owner=lease_owner,
            fencing_token=fencing_token,
            state="restoring",
            require_unexpired_now=check_now,
        ),
        {"_id": 1},
    )
    return found is not None


def _opt_session(session: Any) -> dict[str, Any]:
    return {"session": session} if session is not None else {}


def _coerce_utc(dt: Any) -> datetime | None:
    if not isinstance(dt, datetime):
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _get_lease_seconds() -> int:
    if has_app_context():
        val = current_app.config.get("STOCK_RESTORATION_LEASE_SECONDS")
        if isinstance(val, int) and val > 0:
            return val
    return DEFAULT_STOCK_RESTORATION_LEASE_SECONDS


def _find_any_order(identifier: str, *, session: Any = None) -> dict[str, Any] | None:
    db = get_db()
    cleaned = str(identifier or "").strip()
    if not cleaned:
        return None
    extra = _opt_session(session)
    if ObjectId.is_valid(cleaned):
        found = db.orders.find_one({"_id": ObjectId(cleaned)}, **extra)
        if found:
            return found
    return db.orders.find_one({"order_id": cleaned}, **extra)


def get_admin_dashboard() -> dict[str, Any]:
    """Compute real operational counts, inventory health, and recent order metrics."""
    db = get_db()
    recover_pending_stuck_restorations(db)
    products = list(db.products.find({}))
    orders = list(db.orders.find({}))
    customers_count = db.users.count_documents({"role": "customer"})

    orders.sort(key=lambda d: format_iso(d.get("created_at")) or "", reverse=True)
    non_cancelled_orders = [o for o in orders if o.get("order_status") != "Cancelled"]
    recognized_total_inr = sum(int(o.get("total_amount_inr", 0)) for o in non_cancelled_orders)

    visible_products = [p for p in products if _is_product_visible(p)]
    low_stock_count = sum(
        1 for p in visible_products if 0 < int(p.get("stock_count", 0)) <= 5
    )
    out_of_stock_count = sum(
        1 for p in visible_products if not p.get("in_stock") or int(p.get("stock_count", 0)) <= 0
    )

    return {
        "metrics": {
            "totalProducts": len(products),
            "totalOrders": len(orders),
            "totalCustomers": customers_count,
            "lowStockProducts": low_stock_count,
            "outOfStockProducts": out_of_stock_count,
            "nonCancelledOrderTotalInr": recognized_total_inr,
        },
        "recentOrders": [serialize_order(o) for o in orders[:8]],
    }


def list_admin_orders(status_filter: str | None = None) -> list[dict[str, Any]]:
    db = get_db()
    recover_pending_stuck_restorations(db)
    query: dict[str, Any] = {}
    if status_filter and status_filter != "All":
        if status_filter not in ALLOWED_ORDER_STATUSES:
            raise ApiError("Invalid order status filter.", status_code=400, code="INVALID_FILTER")
        query["order_status"] = status_filter

    orders = list(db.orders.find(query))
    orders.sort(key=lambda d: format_iso(d.get("created_at")) or "", reverse=True)
    return [serialize_order(o) for o in orders]


def _validate_transition(prev_status: str, next_status: str) -> None:
    if prev_status in TERMINAL_ORDER_STATUSES:
        raise ApiError(
            f'Order is already in terminal state "{prev_status}" and cannot be transitioned to "{next_status}".',
            status_code=409,
            code="INVALID_ORDER_STATUS_TRANSITION",
        )
    allowed_next = ORDER_STATUS_TRANSITIONS.get(prev_status, ())
    if next_status not in allowed_next:
        raise ApiError(
            f'Invalid order status transition from "{prev_status}" to "{next_status}".',
            status_code=409,
            code="INVALID_ORDER_STATUS_TRANSITION",
        )


def _aggregate_order_items(items: list[dict[str, Any]]) -> list[tuple[ObjectId, int]]:
    """Aggregate line quantities per distinct ObjectId so multi-variant items restore in full."""
    totals: dict[ObjectId, int] = {}
    for item in items:
        pid = item.get("productId")
        qty = int(item.get("quantity", 0))
        if not (pid and ObjectId.is_valid(pid) and qty > 0):
            continue
        prod_oid = ObjectId(pid)
        totals[prod_oid] = totals.get(prod_oid, 0) + qty
    return list(totals.items())


def _apply_product_stock_restore(
    db: Any,
    aggregated_items: list[tuple[ObjectId, int]],
    *,
    tx_id: str,
    now: Any,
    session: Any = None,
    applied_out: list[tuple[ObjectId, int]] | None = None,
    lease_guard: Callable[[], bool] | None = None,
) -> list[tuple[ObjectId, int]]:
    """Idempotently restore aggregated inventory per transition ID, enforcing active lease guards."""
    extra = _opt_session(session)
    applied_restores = applied_out if applied_out is not None else []
    for prod_oid, qty in aggregated_items:
        if lease_guard is not None and not lease_guard():
            raise _LostRestorationLeaseError()
        prod_before = db.products.find_one_and_update(
            {
                "_id": prod_oid,
                "applied_stock_transitions": {"$ne": tx_id},
            },
            {
                "$inc": {"stock_count": qty, "version": 1},
                "$set": {"in_stock": True, "updated_at": now},
                "$addToSet": {"applied_stock_transitions": tx_id},
            },
            return_document=ReturnDocument.BEFORE,
            **extra,
        )
        if prod_before is not None:
            applied_restores.append((prod_oid, qty))
    return applied_restores


def _compensate_stock_restore(
    db: Any,
    applied_restores: list[tuple[ObjectId, int]],
    *,
    tx_id: str,
) -> None:
    """Revert partial stock increments recorded during an aborted non-TX cancellation."""
    for prod_oid, qty in reversed(applied_restores):
        try:
            reverted_prod = db.products.find_one_and_update(
                {
                    "_id": prod_oid,
                    "applied_stock_transitions": tx_id,
                    "stock_count": {"$gte": qty},
                },
                {
                    "$inc": {"stock_count": -qty, "version": 1},
                    "$pull": {"applied_stock_transitions": tx_id},
                    "$set": {"updated_at": utcnow()},
                },
                return_document=ReturnDocument.AFTER,
            )
            if reverted_prod is not None and int(reverted_prod.get("stock_count", 0)) <= 0:
                db.products.update_one(
                    {"_id": prod_oid, "stock_count": {"$lte": 0}},
                    {"$set": {"in_stock": False, "stock_count": 0}},
                )
        except Exception:
            pass


def _is_restoration_lease_expired(order_doc: dict[str, Any], now: datetime) -> bool:
    lease = _coerce_utc(order_doc.get("stock_restoration_lease_expires_at"))
    if lease is None:
        return True
    return lease <= now


def recover_stuck_order_restoration(
    db: Any,
    order_doc: dict[str, Any],
    *,
    now: datetime | None = None,
) -> dict[str, Any] | None:
    """
    Safely recover an order left in `stock_restoration_state='restoring'` with an expired lease
    (e.g. after a worker crash), acquiring a unique lease owner + monotonic fencing token and
    idempotently restoring only SKUs missing `stock_restored_transition_id`.
    """
    if (
        order_doc.get("order_status") != "Cancelled"
        or order_doc.get("stock_restoration_state") != "restoring"
    ):
        return order_doc

    ref_now = now or utcnow()
    if not _is_restoration_lease_expired(order_doc, ref_now):
        return None

    tx_id = str(order_doc.get("stock_restored_transition_id") or "").strip()
    if not tx_id:
        return None

    lease_seconds = _get_lease_seconds()
    recovery_owner = _new_lease_owner()
    claim = db.orders.find_one_and_update(
        {
            "_id": order_doc["_id"],
            "order_status": "Cancelled",
            "stock_restoration_state": "restoring",
            "$or": [
                {"stock_restoration_lease_expires_at": {"$lte": ref_now}},
                {"stock_restoration_lease_expires_at": {"$exists": False}},
            ],
        },
        {
            "$set": {
                "stock_restoration_lease_owner": recovery_owner,
                "stock_restoration_lease_expires_at": ref_now + timedelta(seconds=lease_seconds),
                "updated_at": ref_now,
            },
            "$inc": {"version": 1, "stock_restoration_fencing_token": 1},
        },
        return_document=ReturnDocument.AFTER,
    )
    if claim is None:
        return db.orders.find_one({"_id": order_doc["_id"]})

    recovery_fence = int(claim["stock_restoration_fencing_token"])
    order_oid = claim["_id"]
    aggregated = _aggregate_order_items(claim.get("items", []))

    try:
        _apply_product_stock_restore(
            db,
            aggregated,
            tx_id=tx_id,
            now=utcnow(),
            lease_guard=lambda: _has_active_lease(
                db,
                order_oid,
                tx_id=tx_id,
                lease_owner=recovery_owner,
                fencing_token=recovery_fence,
            ),
        )
        completed = db.orders.find_one_and_update(
            _fenced_lease_filter(
                order_oid,
                tx_id=tx_id,
                lease_owner=recovery_owner,
                fencing_token=recovery_fence,
                state="restoring",
                require_unexpired_now=utcnow(),
            ),
            {
                "$set": {"stock_restoration_state": "completed", "updated_at": utcnow()},
                "$inc": {"version": 1},
                "$unset": {
                    "stock_restoration_lease_expires_at": "",
                    "stock_restoration_lease_owner": "",
                },
            },
            return_document=ReturnDocument.AFTER,
        )
        return completed
    except _LostRestorationLeaseError:
        return None
    except Exception:
        # Fenced early lease release ONLY if this recovery worker still holds its own fence.
        try:
            db.orders.update_one(
                _fenced_lease_filter(
                    order_oid,
                    tx_id=tx_id,
                    lease_owner=recovery_owner,
                    fencing_token=recovery_fence,
                    state="restoring",
                ),
                {"$set": {"stock_restoration_lease_expires_at": utcnow(), "updated_at": utcnow()}},
            )
        except Exception:
            pass
        raise


def recover_pending_stuck_restorations(db: Any, *, limit: int = 25) -> int:
    """Reconcile bounded batch of expired-lease crashed order cancellations."""
    now = utcnow()
    stuck_docs = list(
        db.orders.find(
            {
                "order_status": "Cancelled",
                "stock_restoration_state": "restoring",
                "$or": [
                    {"stock_restoration_lease_expires_at": {"$lte": now}},
                    {"stock_restoration_lease_expires_at": {"$exists": False}},
                ],
            }
        ).limit(limit)
    )
    recovered_count = 0
    for doc in stuck_docs:
        result = recover_stuck_order_restoration(db, doc, now=now)
        if result is not None and result.get("stock_restoration_state") == "completed":
            recovered_count += 1
    return recovered_count


def _restore_order_items_with_compensation(
    db: Any,
    order_oid: ObjectId,
    prev_status: str,
    items: list[dict[str, Any]],
    *,
    tx_id: str,
    lease_owner: str,
    fencing_token: int,
    clean_idem: str | None,
    now: Any,
) -> bool:
    """
    Restore inventory idempotently per transition ID using order-first fenced lease checks.
    Returns True if this worker completed restoration under its active lease, False if it lost
    ownership to a newer recovery worker without mutating newer state.
    """
    aggregated_items = _aggregate_order_items(items)
    applied_restores: list[tuple[ObjectId, int]] = []
    try:
        _apply_product_stock_restore(
            db,
            aggregated_items,
            tx_id=tx_id,
            now=now,
            applied_out=applied_restores,
            lease_guard=lambda: _has_active_lease(
                db,
                order_oid,
                tx_id=tx_id,
                lease_owner=lease_owner,
                fencing_token=fencing_token,
            ),
        )
        completed = db.orders.find_one_and_update(
            _fenced_lease_filter(
                order_oid,
                tx_id=tx_id,
                lease_owner=lease_owner,
                fencing_token=fencing_token,
                state="restoring",
                require_unexpired_now=utcnow(),
            ),
            {
                "$set": {"stock_restoration_state": "completed", "updated_at": utcnow()},
                "$inc": {"version": 1},
                "$unset": {
                    "stock_restoration_lease_expires_at": "",
                    "stock_restoration_lease_owner": "",
                },
            },
            return_document=ReturnDocument.AFTER,
        )
        return completed is not None
    except _LostRestorationLeaseError:
        # Lease was reclaimed or completed by a newer worker; never compensate or revert.
        return False
    except Exception as restore_exc:
        # Fence order into `rolling_back` BEFORE touching any product stock during compensation.
        abort_claim = db.orders.find_one_and_update(
            _fenced_lease_filter(
                order_oid,
                tx_id=tx_id,
                lease_owner=lease_owner,
                fencing_token=fencing_token,
                state="restoring",
                require_unexpired_now=utcnow(),
            ),
            {
                "$set": {"stock_restoration_state": "rolling_back", "updated_at": utcnow()},
                "$inc": {"version": 1},
            },
            return_document=ReturnDocument.AFTER,
        )
        if abort_claim is None:
            raise ApiError(
                "Order cancellation lease expired or moved to a recovery worker.",
                status_code=409,
                code="CONCURRENT_ORDER_MODIFICATION",
            ) from restore_exc

        _compensate_stock_restore(db, applied_restores, tx_id=tx_id)
        try:
            unset_fields: dict[str, Any] = {
                "stock_restoration_lease_expires_at": "",
                "stock_restoration_lease_owner": "",
                "stock_restored_transition_id": "",
            }
            if clean_idem:
                unset_fields[f"status_idempotency.{clean_idem}"] = ""
            db.orders.update_one(
                _fenced_lease_filter(
                    order_oid,
                    tx_id=tx_id,
                    lease_owner=lease_owner,
                    fencing_token=fencing_token,
                    state="rolling_back",
                ),
                {
                    "$set": {
                        "order_status": prev_status,
                        "stock_restored": False,
                        "stock_restoration_state": "rolled_back",
                        "updated_at": utcnow(),
                    },
                    "$inc": {"version": 1},
                    "$pull": {"timeline": {"transitionId": tx_id}},
                    "$unset": unset_fields,
                },
            )
        except Exception:
            pass
        raise


def _handle_lost_cas_race(
    db: Any,
    order_oid: ObjectId,
    next_status: str,
    clean_idem: str | None,
    *,
    session: Any = None,
) -> tuple[dict[str, Any], bool]:
    """
    Resolve outcome cleanly when another concurrent worker won the atomic CAS transition.
    Never claims HTTP 200 Cancelled while `stock_restoration_state` is `restoring` or `rolling_back`.
    """
    extra = _opt_session(session)
    latest = db.orders.find_one({"_id": order_oid}, **extra)
    if not latest:
        raise ApiError("Order not found.", status_code=404, code="ORDER_NOT_FOUND")

    if session is None and latest.get("stock_restoration_state") in ACTIVE_RESTORATION_STATES:
        if latest.get("stock_restoration_state") == "restoring" and _is_restoration_lease_expired(
            latest, utcnow()
        ):
            recovered = recover_stuck_order_restoration(db, latest)
            if recovered is not None:
                latest = recovered
        else:
            for _ in range(MAX_RESTORING_POLL_STEPS):
                time.sleep(RESTORING_POLL_SLEEP_SECONDS)
                polled = db.orders.find_one({"_id": order_oid})
                if not polled:
                    break
                latest = polled
                if latest.get("stock_restoration_state") not in ACTIVE_RESTORATION_STATES:
                    break
                if latest.get("stock_restoration_state") == "restoring" and _is_restoration_lease_expired(
                    latest, utcnow()
                ):
                    recovered = recover_stuck_order_restoration(db, latest)
                    if recovered is not None:
                        latest = recovered
                    break

    if latest.get("stock_restoration_state") in ACTIVE_RESTORATION_STATES:
        raise ApiError(
            "Order cancellation is currently in progress. Please review and retry momentarily.",
            status_code=409,
            code="CONCURRENT_ORDER_MODIFICATION",
        )

    if clean_idem:
        idem_map = latest.get("status_idempotency") or {}
        if clean_idem in idem_map:
            if idem_map[clean_idem] == next_status:
                return serialize_order(latest), True
            raise ApiError(
                "Idempotency-Key was already used for a different order status transition.",
                status_code=409,
                code="IDEMPOTENCY_KEY_CONFLICT",
            )

    current_status = str(latest.get("order_status") or "")
    if current_status == next_status:
        return serialize_order(latest), True

    _validate_transition(current_status, next_status)
    raise ApiError(
        "Order status was modified concurrently by another request. Please review and retry.",
        status_code=409,
        code="CONCURRENT_ORDER_MODIFICATION",
    )


def _normalize_idempotency_key(raw_key: str | None) -> str | None:
    clean = (raw_key or "").strip() or None
    if clean and ("." in clean or "$" in clean):
        clean = clean.replace(".", "_").replace("$", "_")
    return clean


def _build_cas_claim_parts(
    order: dict[str, Any],
    prev_status: str,
    next_status: str,
    note: str,
    tx_id: str,
    clean_idem: str | None,
    now: datetime,
    *,
    is_tx: bool,
    lease_owner: str | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    prev_version = order.get("version")
    cas_filter: dict[str, Any] = {
        "_id": order["_id"],
        "order_status": prev_status,
    }
    if prev_version is None:
        cas_filter["version"] = {"$exists": False}
    else:
        cas_filter["version"] = prev_version

    if next_status == "Cancelled":
        cas_filter["stock_restored"] = {"$ne": True}

    set_fields: dict[str, Any] = {
        "order_status": next_status,
        "updated_at": now,
        "last_transition_id": tx_id,
    }
    inc_fields: dict[str, int] = {"version": 1}
    if next_status == "Cancelled":
        set_fields["stock_restored"] = True
        set_fields["stock_restoration_state"] = "completed" if is_tx else "restoring"
        set_fields["stock_restored_transition_id"] = tx_id
        if not is_tx:
            set_fields["stock_restoration_lease_owner"] = lease_owner or _new_lease_owner()
            set_fields["stock_restoration_started_at"] = now
            set_fields["stock_restoration_lease_expires_at"] = now + timedelta(
                seconds=_get_lease_seconds()
            )
            inc_fields["stock_restoration_fencing_token"] = 1
    if clean_idem:
        set_fields[f"status_idempotency.{clean_idem}"] = next_status

    update_doc: dict[str, Any] = {
        "$set": set_fields,
        "$inc": inc_fields,
        "$push": {
            "timeline": {
                "status": next_status,
                "note": note,
                "timestamp": now,
                "transitionId": tx_id,
            }
        },
    }
    return cas_filter, update_doc


def _check_preconditions_or_replay(
    order: dict[str, Any],
    next_status: str,
    clean_idem: str | None,
) -> tuple[dict[str, Any], bool] | None:
    if clean_idem:
        idem_map = order.get("status_idempotency") or {}
        if clean_idem in idem_map:
            if idem_map[clean_idem] == next_status:
                if order.get("stock_restoration_state") in ACTIVE_RESTORATION_STATES:
                    return None
                return serialize_order(order), True
            raise ApiError(
                "Idempotency-Key was already used for a different order status transition.",
                status_code=409,
                code="IDEMPOTENCY_KEY_CONFLICT",
            )

    prev_status = str(order.get("order_status") or "")
    if prev_status == next_status:
        if order.get("stock_restoration_state") in ACTIVE_RESTORATION_STATES:
            return None
        return serialize_order(order), True

    _validate_transition(prev_status, next_status)
    return None


def update_admin_order_status(
    order_identifier: str,
    payload: dict[str, Any],
    *,
    idempotency_key: str | None = None,
) -> tuple[dict[str, Any], bool]:
    next_status = str(payload.get("status") or "").strip()
    if next_status not in ALLOWED_ORDER_STATUSES:
        raise ApiError(
            f"Status must be one of: {', '.join(ALLOWED_ORDER_STATUSES)}.",
            status_code=422,
            field_errors={"status": "Invalid order status value."},
            code="VALIDATION_ERROR",
        )

    clean_idem = _normalize_idempotency_key(idempotency_key or payload.get("idempotencyKey"))
    note = str(payload.get("note") or f"Status updated to {next_status} by admin.").strip()
    db = get_db()
    mongo_client = current_app.extensions.get("mongo_client") if has_app_context() else None

    if supports_transactions(mongo_client):
        tx_id = f"tr-{secrets.token_hex(8)}"

        def _tx_transition(session: Any) -> tuple[dict[str, Any], bool]:
            current_order = _find_any_order(order_identifier, session=session)
            if not current_order:
                raise ApiError("Order not found.", status_code=404, code="ORDER_NOT_FOUND")

            if current_order.get("stock_restoration_state") == "restoring":
                # Reconcile legacy in-flight non-TX cancellation atomically inside transaction.
                tx_recover_id = str(
                    current_order.get("stock_restored_transition_id") or tx_id
                )
                aggregated = _aggregate_order_items(current_order.get("items", []))
                _apply_product_stock_restore(
                    db, aggregated, tx_id=tx_recover_id, now=utcnow(), session=session
                )
                reconciled = db.orders.find_one_and_update(
                    {"_id": current_order["_id"], "stock_restoration_state": "restoring"},
                    {
                        "$set": {"stock_restoration_state": "completed", "updated_at": utcnow()},
                        "$unset": {
                            "stock_restoration_lease_expires_at": "",
                            "stock_restoration_lease_owner": "",
                        },
                    },
                    return_document=ReturnDocument.AFTER,
                    session=session,
                )
                if reconciled:
                    current_order = reconciled

            replay = _check_preconditions_or_replay(current_order, next_status, clean_idem)
            if replay is not None:
                return replay

            now = utcnow()
            prev_status = str(current_order.get("order_status") or "")
            cas_filter, update_doc = _build_cas_claim_parts(
                current_order,
                prev_status,
                next_status,
                note,
                tx_id,
                clean_idem,
                now,
                is_tx=True,
            )
            claimed_tx = db.orders.find_one_and_update(
                cas_filter,
                update_doc,
                return_document=ReturnDocument.AFTER,
                session=session,
            )
            if claimed_tx is None:
                return _handle_lost_cas_race(
                    db, current_order["_id"], next_status, clean_idem, session=session
                )

            if next_status == "Cancelled":
                aggregated = _aggregate_order_items(claimed_tx.get("items", []))
                _apply_product_stock_restore(
                    db, aggregated, tx_id=tx_id, now=now, session=session
                )
            return serialize_order(claimed_tx), False

        try:
            return run_mongo_transaction(mongo_client, _tx_transition)
        except Exception as exc:
            if not is_unsupported_transaction_error(exc):
                raise

    # Atomic Compare-And-Set + Compensation + Fenced Crash-Recovery fallback
    order = _find_any_order(order_identifier)
    if not order:
        raise ApiError("Order not found.", status_code=404, code="ORDER_NOT_FOUND")

    if order.get("stock_restoration_state") in ACTIVE_RESTORATION_STATES:
        return _handle_lost_cas_race(db, order["_id"], next_status, clean_idem)

    replay = _check_preconditions_or_replay(order, next_status, clean_idem)
    if replay is not None:
        return replay

    now = utcnow()
    tx_id = f"tr-{secrets.token_hex(8)}"
    lease_owner = _new_lease_owner()
    prev_status = str(order.get("order_status") or "")
    cas_filter, update_doc = _build_cas_claim_parts(
        order,
        prev_status,
        next_status,
        note,
        tx_id,
        clean_idem,
        now,
        is_tx=False,
        lease_owner=lease_owner,
    )
    claimed = db.orders.find_one_and_update(
        cas_filter,
        update_doc,
        return_document=ReturnDocument.AFTER,
    )
    if claimed is None:
        return _handle_lost_cas_race(db, order["_id"], next_status, clean_idem)

    if next_status == "Cancelled":
        completed_own_lease = _restore_order_items_with_compensation(
            db,
            claimed["_id"],
            prev_status,
            claimed.get("items", []),
            tx_id=tx_id,
            lease_owner=str(claimed["stock_restoration_lease_owner"]),
            fencing_token=int(claimed["stock_restoration_fencing_token"]),
            clean_idem=clean_idem,
            now=now,
        )
        if not completed_own_lease:
            return _handle_lost_cas_race(db, order["_id"], next_status, clean_idem)

    refreshed = db.orders.find_one({"_id": order["_id"]})
    assert refreshed is not None
    return serialize_order(refreshed), False


def list_admin_customers() -> list[dict[str, Any]]:
    db = get_db()
    customers = list(db.users.find({"role": "customer"}))
    customers.sort(key=lambda u: format_iso(u.get("created_at")) or "", reverse=True)

    orders_by_customer: dict[str, int] = {}
    for order in db.orders.find({}, {"customer_id": 1}):
        cid = str(order.get("customer_id", ""))
        orders_by_customer[cid] = orders_by_customer.get(cid, 0) + 1

    result: list[dict[str, Any]] = []
    for user in customers:
        serialized = serialize_public_user(user)
        serialized["orderCount"] = orders_by_customer.get(serialized["id"], 0)
        result.append(serialized)
    return result


def list_admin_inventory() -> list[dict[str, Any]]:
    db = get_db()
    recover_pending_stuck_restorations(db)
    products = list(db.products.find({}))
    products.sort(
        key=lambda p: (0 if _is_product_visible(p) else 1, int(p.get("stock_count", 0)), p.get("name", ""))
    )
    return [serialize_product(p) for p in products]
