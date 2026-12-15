from .admin import admin_bp
from .auth import auth_bp
from .cart import cart_bp
from .orders import orders_bp
from .products import products_bp
from .users import account_bp

ALL_BLUEPRINTS = (
    auth_bp,
    products_bp,
    account_bp,
    cart_bp,
    orders_bp,
    admin_bp,
)

__all__ = [
    "ALL_BLUEPRINTS",
    "account_bp",
    "admin_bp",
    "auth_bp",
    "cart_bp",
    "orders_bp",
    "products_bp",
]
