from __future__ import annotations

from flask import Blueprint, g, request

from ..middleware import require_auth
from ..services import commerce_service
from ..utils import ApiError, success_response

orders_bp = Blueprint("orders", __name__, url_prefix="/api/orders")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@orders_bp.post("")
@require_auth
def create_order():
    payload = _json_body()
    idempotency_key = request.headers.get("Idempotency-Key")
    order, created = commerce_service.create_customer_order(
        g.current_user,
        payload,
        idempotency_key=idempotency_key,
    )
    return success_response(
        {"order": order, "duplicatePrevented": not created},
        message="Order recorded." if created else "Existing order returned.",
        status_code=201 if created else 200,
    )


@orders_bp.get("")
@require_auth
def list_orders():
    orders = commerce_service.list_customer_orders(g.current_user["_id"])
    return success_response({"orders": orders})


@orders_bp.get("/<order_id>")
@require_auth
def get_order(order_id: str):
    order = commerce_service.get_customer_order(g.current_user["_id"], order_id)
    return success_response({"order": order})
