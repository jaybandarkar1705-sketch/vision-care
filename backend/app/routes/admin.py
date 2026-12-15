from __future__ import annotations

from flask import Blueprint, request

from ..middleware import require_admin
from ..services import admin_service, product_service
from ..utils import ApiError, success_response

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@admin_bp.get("/dashboard")
@require_admin
def dashboard():
    summary = admin_service.get_admin_dashboard()
    return success_response(summary)


@admin_bp.get("/orders")
@require_admin
def list_orders():
    status_filter = request.args.get("status")
    orders = admin_service.list_admin_orders(status_filter)
    return success_response({"orders": orders})


@admin_bp.put("/orders/<order_id>/status")
@require_admin
def update_order_status(order_id: str):
    payload = _json_body()
    idempotency_key = request.headers.get("Idempotency-Key")
    order, idempotent_replay = admin_service.update_admin_order_status(
        order_id,
        payload,
        idempotency_key=idempotency_key,
    )
    return success_response(
        {"order": order, "idempotentReplay": idempotent_replay},
        message="Order status unchanged." if idempotent_replay else "Order status updated.",
    )


@admin_bp.get("/customers")
@require_admin
def list_customers():
    customers = admin_service.list_admin_customers()
    return success_response({"customers": customers})


@admin_bp.get("/inventory")
@require_admin
def list_inventory():
    inventory = admin_service.list_admin_inventory()
    return success_response({"inventory": inventory})


@admin_bp.get("/products")
@require_admin
def list_admin_products():
    result = product_service.list_products(request.args.to_dict(), include_archived=True)
    return success_response(result)
