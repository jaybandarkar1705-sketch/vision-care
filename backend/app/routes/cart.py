from __future__ import annotations

from flask import Blueprint, g, request

from ..middleware import require_auth
from ..services import commerce_service
from ..utils import ApiError, success_response

cart_bp = Blueprint("cart", __name__, url_prefix="/api/cart")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@cart_bp.get("")
@require_auth
def get_cart():
    coupon = request.args.get("coupon")
    cart = commerce_service.get_customer_cart(g.current_user["_id"], coupon_override=coupon)
    return success_response({"cart": cart})


@cart_bp.post("/items")
@require_auth
def add_item():
    payload = _json_body()
    cart = commerce_service.add_item_to_cart(g.current_user["_id"], payload)
    return success_response({"cart": cart}, message="Added item to cart.", status_code=201)


@cart_bp.put("/items/<product_id>")
@require_auth
def update_item(product_id: str):
    payload = _json_body()
    cart = commerce_service.update_cart_item(g.current_user["_id"], product_id, payload)
    return success_response({"cart": cart}, message="Cart item updated.")


@cart_bp.delete("/items/<product_id>")
@require_auth
def delete_item(product_id: str):
    variant_name = request.args.get("variant")
    cart = commerce_service.remove_cart_item(
        g.current_user["_id"], product_id, variant_name=variant_name
    )
    return success_response({"cart": cart}, message="Item removed from cart.")
