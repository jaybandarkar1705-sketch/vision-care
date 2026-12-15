from __future__ import annotations

from flask import Blueprint, g, request

from ..middleware import require_auth
from ..services import account_service, auth_service
from ..utils import ApiError, success_response

account_bp = Blueprint("account", __name__, url_prefix="/api")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@account_bp.get("/users/me")
@require_auth
def get_profile():
    return success_response({"user": auth_service.serialize_public_user(g.current_user)})


@account_bp.put("/users/me")
@require_auth
def update_profile():
    payload = _json_body()
    user = account_service.update_customer_profile(g.current_user, payload)
    return success_response({"user": user}, message="Profile updated.")


@account_bp.get("/addresses")
@require_auth
def get_addresses():
    addresses = account_service.list_customer_addresses(g.current_user["_id"])
    return success_response({"addresses": addresses})


@account_bp.post("/addresses")
@require_auth
def create_address():
    payload = _json_body()
    address = account_service.create_customer_address(g.current_user["_id"], payload)
    return success_response(
        {"address": address},
        message="Address added.",
        status_code=201,
    )


@account_bp.put("/addresses/<address_id>")
@require_auth
def update_address(address_id: str):
    payload = _json_body()
    address = account_service.update_customer_address(
        g.current_user["_id"], address_id, payload
    )
    return success_response({"address": address}, message="Address updated.")


@account_bp.delete("/addresses/<address_id>")
@require_auth
def delete_address(address_id: str):
    account_service.delete_customer_address(g.current_user["_id"], address_id)
    return success_response(message="Address removed.")


@account_bp.get("/wishlist")
@require_auth
def get_wishlist():
    wishlist = account_service.get_customer_wishlist(g.current_user["_id"])
    return success_response({"wishlist": wishlist})


@account_bp.post("/wishlist/<product_id>")
@require_auth
def add_wishlist(product_id: str):
    wishlist = account_service.add_to_customer_wishlist(g.current_user["_id"], product_id)
    return success_response({"wishlist": wishlist}, message="Added to wishlist.")


@account_bp.delete("/wishlist/<product_id>")
@require_auth
def remove_wishlist(product_id: str):
    wishlist = account_service.remove_from_customer_wishlist(
        g.current_user["_id"], product_id
    )
    return success_response({"wishlist": wishlist}, message="Removed from wishlist.")
