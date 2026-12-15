from __future__ import annotations

import mongomock
import pytest

from app import create_app
from app.config import TestConfig
from app.extensions import get_db
from app.services import auth_service, product_service

CSRF_HEADERS = {"X-Requested-With": "XMLHttpRequest"}


@pytest.fixture()
def test_db():
    """Fresh isolated in-memory mongomock database per test case; never touches production DB."""
    client = mongomock.MongoClient()
    db = client["sakharkar_vision_care_test"]
    yield db
    client.drop_database("sakharkar_vision_care_test")


@pytest.fixture()
def app(test_db):
    application = create_app(TestConfig(), db_override=test_db)
    yield application


@pytest.fixture()
def client(app):
    return app.test_client()


def register_and_login(
    client,
    *,
    full_name: str = "Ananya Customer",
    email: str = "ananya@example.com",
    phone: str = "+91 98200 11223",
    password: str = "Vision@2026!",
):
    res = client.post(
        "/api/auth/register",
        json={
            "fullName": full_name,
            "email": email,
            "phone": phone,
            "password": password,
            "confirmPassword": password,
        },
        headers=CSRF_HEADERS,
    )
    return res


def seed_admin_and_login(app):
    """Create a fresh test admin account directly via service helper and return an authenticated client."""
    admin_client = app.test_client()
    with app.app_context():
        auth_service.create_admin_account(
            full_name="Store Admin",
            email_raw="admin@sakharkar.test",
            phone="+91 98200 99887",
            password="Admin#Strong2026",
        )
    res = admin_client.post(
        "/api/auth/login",
        json={"email": "admin@sakharkar.test", "password": "Admin#Strong2026"},
        headers=CSRF_HEADERS,
    )
    assert res.status_code == 200
    return admin_client


def create_sample_product(
    app,
    *,
    name: str = "Test Eyeglass Frame",
    slug: str = "test-eyeglass-frame",
    category: str = "eyeglasses",
    price_inr: int = 3200,
    discount_price_inr: int | None = None,
    stock_count: int = 10,
):
    with app.app_context():
        payload = {
            "name": name,
            "slug": slug,
            "category": category,
            "collectionTag": "classic",
            "frameType": "full-rim",
            "priceInr": price_inr,
            "stockCount": stock_count,
            "inStock": stock_count > 0,
            "description": "Sample eyewear frame created in automated test fixture.",
            "images": ["https://example.com/frame-1.jpg"],
            "variants": [{"name": "Deep Navy", "hex": "#101B2D"}],
        }
        if discount_price_inr is not None:
            payload["discountPriceInr"] = discount_price_inr
        return product_service.create_product(payload)
