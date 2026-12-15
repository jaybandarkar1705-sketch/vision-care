from __future__ import annotations

from flask import Blueprint, request

from ..middleware import require_admin
from ..services import product_service
from ..utils import ApiError, success_response

products_bp = Blueprint("products", __name__, url_prefix="/api/products")


def _json_body() -> dict:
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", status_code=400, code="INVALID_JSON")
    return data


@products_bp.get("")
def get_products():
    result = product_service.list_products(request.args.to_dict())
    return success_response(result)


@products_bp.get("/<identifier>")
def get_product(identifier: str):
    product = product_service.get_product_detail(identifier)
    return success_response({"product": product})


@products_bp.post("")
@require_admin
def create_product():
    payload = _json_body()
    product = product_service.create_product(payload)
    return success_response(
        {"product": product},
        message="Product created.",
        status_code=201,
    )


@products_bp.put("/<identifier>")
@require_admin
def update_product(identifier: str):
    payload = _json_body()
    product = product_service.update_product(identifier, payload)
    return success_response({"product": product}, message="Product updated.")


@products_bp.delete("/<identifier>")
@require_admin
def delete_product(identifier: str):
    product_service.delete_product(identifier)
    return success_response(message="Product deleted.")
