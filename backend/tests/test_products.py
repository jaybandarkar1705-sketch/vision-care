from __future__ import annotations

from tests.conftest import (
    CSRF_HEADERS,
    create_sample_product,
    register_and_login,
    seed_admin_and_login,
)


def test_public_product_search_filter_sort_and_pagination(app, client):
    create_sample_product(
        app,
        name="Aurelia Navy Optical",
        slug="aurelia-navy",
        category="eyeglasses",
        price_inr=4500,
        discount_price_inr=3600,
        stock_count=8,
    )
    create_sample_product(
        app,
        name="Solstice Havana Sun",
        slug="solstice-havana",
        category="sunglasses",
        price_inr=5200,
        stock_count=0,
    )
    create_sample_product(
        app,
        name="Kairo Minimal Optical",
        slug="kairo-minimal",
        category="eyeglasses",
        price_inr=2800,
        stock_count=4,
    )

    all_res = client.get("/api/products")
    assert all_res.status_code == 200
    assert all_res.get_json()["pagination"]["total"] == 3

    filtered = client.get("/api/products?category=eyeglasses&inStockOnly=true&sortBy=price-asc")
    assert filtered.status_code == 200
    items = filtered.get_json()["products"]
    assert len(items) == 2
    assert items[0]["slug"] == "kairo-minimal"
    assert items[1]["slug"] == "aurelia-navy"

    searched = client.get("/api/products?search=Havana")
    assert searched.status_code == 200
    assert len(searched.get_json()["products"]) == 1

    paged = client.get("/api/products?limit=2&page=2")
    assert paged.status_code == 200
    assert len(paged.get_json()["products"]) == 1

    detail = client.get("/api/products/aurelia-navy")
    assert detail.status_code == 200
    assert detail.get_json()["product"]["priceInr"] == 4500


def test_only_admin_can_create_update_or_delete_products(app, client):
    register_and_login(client, email="buyer@example.com")
    customer_create = client.post(
        "/api/products",
        json={
            "name": "Unauthorized Frame",
            "category": "eyeglasses",
            "priceInr": 3000,
            "stockCount": 5,
            "description": "Attempted by non-admin user.",
            "images": ["https://example.com/unauth.jpg"],
        },
        headers=CSRF_HEADERS,
    )
    assert customer_create.status_code == 403

    admin = seed_admin_and_login(app)
    created = admin.post(
        "/api/products",
        json={
            "name": "Admin Created Frame",
            "category": "sunglasses",
            "priceInr": 4900,
            "discountPriceInr": 4200,
            "stockCount": 12,
            "frameMaterial": "Acetate",
            "description": "Created cleanly by admin endpoint.",
            "images": ["https://example.com/frame.jpg"],
            "variants": [{"name": "Deep Navy", "hex": "#101B2D"}],
        },
        headers=CSRF_HEADERS,
    )
    assert created.status_code == 201
    prod_id = created.get_json()["product"]["id"]

    updated = admin.put(
        f"/api/products/{prod_id}",
        json={"stockCount": 5, "priceInr": 4700},
        headers=CSRF_HEADERS,
    )
    assert updated.status_code == 200
    assert updated.get_json()["product"]["stockCount"] == 5

    deleted = admin.delete(f"/api/products/{prod_id}", headers=CSRF_HEADERS)
    assert deleted.status_code == 200
    assert admin.get(f"/api/products/{prod_id}").status_code == 404


def test_list_products_normalizes_case_variants_and_visibility(app, client):
    from app.extensions import get_db
    from app.utils.responses import utcnow

    now = utcnow()
    with app.app_context():
        db = get_db()
        db.products.insert_many(
            [
                {
                    "name": "Capitalized Eyeglasses Frame",
                    "slug": "capitalized-eyeglasses-frame",
                    "category": "Eyeglasses",
                    "collection_tag": "Classic",
                    "frame_type": "Full-Rim",
                    "price_inr": 3800,
                    "stock_count": 6,
                    "description": "Inserted directly with capitalized category and omitted in_stock.",
                    "images": ["https://example.com/cap-eye.jpg"],
                    "variants": [{"name": "Black", "hex": "#101B2D"}],
                    "created_at": now,
                    "updated_at": now,
                },
                {
                    "name": "Archived Optical Frame",
                    "slug": "archived-optical-frame",
                    "category": "eyeglasses",
                    "price_inr": 2900,
                    "stock_count": 3,
                    "in_stock": True,
                    "status": "archived",
                    "description": "Hidden archived item should not appear in storefront listing.",
                    "images": ["https://example.com/archived.jpg"],
                    "variants": [{"name": "Gold", "hex": "#C6A46A"}],
                    "created_at": now,
                    "updated_at": now,
                },
            ]
        )

    all_res = client.get("/api/products")
    assert all_res.status_code == 200
    all_items = all_res.get_json()["products"]
    assert len(all_items) == 1
    assert all_items[0]["slug"] == "capitalized-eyeglasses-frame"
    assert all_items[0]["category"] == "eyeglasses"
    assert all_items[0]["frameType"] == "full-rim"
    assert all_items[0]["collectionTag"] == "classic"
    assert all_items[0]["inStock"] is True

    eye_res = client.get("/api/products?category=eyeglasses&inStockOnly=true")
    assert eye_res.status_code == 200
    assert eye_res.get_json()["pagination"]["total"] == 1
    assert eye_res.get_json()["products"][0]["category"] == "eyeglasses"

    eye_upper_res = client.get("/api/products?category=Eyeglasses")
    assert eye_upper_res.status_code == 200
    assert eye_upper_res.get_json()["pagination"]["total"] == 1

    # Public detail hides archived products
    assert client.get("/api/products/archived-optical-frame").status_code == 404


def test_premium_glasses_category_and_admin_archive_endpoints(app, client):
    register_and_login(client, email="viewer@example.com")
    assert client.get("/api/admin/products").status_code == 403

    admin = seed_admin_and_login(app)
    created = admin.post(
        "/api/products",
        json={
            "name": "Royal Titanium",
            "category": "Premium Glasses",
            "collectionTag": "premium-frames",
            "frameType": "round",
            "priceInr": 4999,
            "stockCount": 8,
            "featured": True,
            "isDemo": True,
            "description": "Signature titanium optical silhouette for client demonstration.",
            "images": ["asset://royal-titanium/1", "asset://royal-titanium/2"],
            "variants": [{"name": "Charcoal & Gold", "hex": "#C6A46A"}],
        },
        headers=CSRF_HEADERS,
    )
    assert created.status_code == 201
    prod = created.get_json()["product"]
    assert prod["category"] == "premium-glasses"
    assert prod["status"] == "active"
    assert prod["isDemo"] is True

    # Filter by canonical slug and human-readable label
    for query_cat in ("premium-glasses", "Premium Glasses"):
        pub_res = client.get(f"/api/products?category={query_cat}")
        assert pub_res.status_code == 200
        assert pub_res.get_json()["pagination"]["total"] == 1
        assert pub_res.get_json()["products"][0]["slug"] == "royal-titanium"

    # Admin can archive without deleting; storefront hides it while admin endpoint lists it
    archived_res = admin.put(
        f"/api/products/{prod['id']}",
        json={"status": "archived"},
        headers=CSRF_HEADERS,
    )
    assert archived_res.status_code == 200
    assert archived_res.get_json()["product"]["status"] == "archived"
    assert archived_res.get_json()["product"]["featured"] is False

    assert client.get("/api/products").get_json()["pagination"]["total"] == 0
    assert client.get(f"/api/products/{prod['id']}").status_code == 404

    admin_archived = admin.get("/api/admin/products?status=archived")
    assert admin_archived.status_code == 200
    assert admin_archived.get_json()["pagination"]["total"] == 1

    # Archived 0-stock items do not trigger active out-of-stock dashboard alerts
    admin.put(
        f"/api/products/{prod['id']}",
        json={"stockCount": 0, "inStock": False},
        headers=CSRF_HEADERS,
    )
    dash_metrics = admin.get("/api/admin/dashboard").get_json()["metrics"]
    assert dash_metrics["totalProducts"] == 1
    assert dash_metrics["outOfStockProducts"] == 0


def test_sync_demo_catalog_idempotent_archive_and_seed(app, client):
    from scripts.sync_demo_catalog import CLIENT_DEMO_PRODUCTS, apply_client_demo_catalog
    from app.extensions import get_db
    from app.utils.responses import utcnow
    from app.utils.validators import validate_product_image_url

    now = utcnow()
    with app.app_context():
        db = get_db()
        # Seed legacy Bluetooth Specs + an unrelated bespoke product
        db.products.insert_many(
            [
                {
                    "name": "Bluetooth Specs",
                    "slug": "bluetooth-specs",
                    "category": "sunglasses",
                    "collection_tag": "classic",
                    "frame_type": "semi-rimless",
                    "price_inr": 4500,
                    "stock_count": 0,
                    "in_stock": False,
                    "featured": True,
                    "description": "Legacy placeholder product.",
                    "images": ["https://example.com/legacy.jpg"],
                    "variants": [{"name": "Deep Navy", "hex": "#101B2D"}],
                    "created_at": now,
                    "updated_at": now,
                },
                {
                    "name": "Existing Client Frame",
                    "slug": "existing-client-frame",
                    "category": "eyeglasses",
                    "collection_tag": "classic",
                    "frame_type": "full-rim",
                    "price_inr": 3200,
                    "stock_count": 5,
                    "in_stock": True,
                    "featured": False,
                    "description": "Existing non-demo item that must not be overwritten.",
                    "images": ["https://example.com/client-frame.jpg"],
                    "variants": [{"name": "Black", "hex": "#242B33"}],
                    "created_at": now,
                    "updated_at": now,
                },
            ]
        )

        first = apply_client_demo_catalog(db)
        assert first["archived_matched"] == 1
        assert first["inserted_count"] == 12
        assert first["skipped_existing_count"] == 0

        # Re-running must insert zero duplicates
        second = apply_client_demo_catalog(db)
        assert second["inserted_count"] == 0
        assert second["skipped_existing_count"] == 12

        archived_bt = db.products.find_one({"slug": "bluetooth-specs"})
        assert archived_bt is not None
        assert archived_bt["status"] == "archived"
        assert archived_bt["featured"] is False

        unrelated = db.products.find_one({"slug": "existing-client-frame"})
        assert unrelated is not None
        assert unrelated["price_inr"] == 3200
        assert unrelated.get("status", "active") != "archived"

        for spec in CLIENT_DEMO_PRODUCTS:
            for img in spec["images"]:
                assert validate_product_image_url(img) is None

    # Public listing excludes archived Bluetooth Specs and returns 13 active items
    assert client.get("/api/products").get_json()["pagination"]["total"] == 13
    assert client.get("/api/products?category=eyeglasses").get_json()["pagination"]["total"] == 5
    assert client.get("/api/products?category=sunglasses").get_json()["pagination"]["total"] == 4
    assert client.get("/api/products?category=premium-glasses").get_json()["pagination"]["total"] == 4
    assert client.get("/api/products/bluetooth-specs").status_code == 404
