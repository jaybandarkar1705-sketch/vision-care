from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

from pymongo.database import Database

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.utils.responses import utcnow

ARCHIVE_TARGET_SLUG = "bluetooth-specs"

CLIENT_DEMO_PRODUCTS: list[dict[str, Any]] = [
    # --- Eyeglasses (4) ---
    {
        "slug": "classic-black",
        "name": "Classic Black",
        "category": "eyeglasses",
        "collection_tag": "classic",
        "frame_type": "full-rim",
        "price_inr": 1499,
        "discount_price_inr": None,
        "stock_count": 18,
        "in_stock": True,
        "version": 1,
        "featured": True,
        "is_new_arrival": False,
        "status": "active",
        "is_demo": True,
        "frame_material": "Matte Acetate",
        "specifications": [],
        "short_description": "Balanced everyday matte black full-rim optical frame with contoured keyhole bridge.",
        "description": (
            "Demonstration optical frame featuring sculpted matte black acetate, smooth temples, "
            "and balanced everyday proportions suited to varied face shapes."
        ),
        "images": ["asset://classic-black/1", "asset://classic-black/2"],
        "alt": "Classic Black full-rim matte acetate optical frame on dark slate and travertine stone",
        "variants": [
            {"name": "Matte Black", "hex": "#242B33"},
            {"name": "Deep Navy", "hex": "#101B2D"},
        ],
    },
    {
        "slug": "urban-square",
        "name": "Urban Square",
        "category": "eyeglasses",
        "collection_tag": "classic",
        "frame_type": "square",
        "price_inr": 1799,
        "discount_price_inr": None,
        "stock_count": 14,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Hand-Finished Acetate",
        "specifications": [],
        "short_description": "Crisp architectural square optical frame with structured acetate browline.",
        "description": (
            "Demonstration square optical frame combining a sharp rectangular silhouette with smooth "
            "temple geometry for structured daily wear."
        ),
        "images": ["asset://urban-square/1", "asset://urban-square/2"],
        "alt": "Urban Square matte navy optical eyeglasses resting on warm travertine stone",
        "variants": [
            {"name": "Deep Navy", "hex": "#101B2D"},
            {"name": "Charcoal Slate", "hex": "#242B33"},
        ],
    },
    {
        "slug": "slim-metal",
        "name": "Slim Metal",
        "category": "eyeglasses",
        "collection_tag": "minimal",
        "frame_type": "semi-rimless",
        "price_inr": 1999,
        "discount_price_inr": None,
        "stock_count": 12,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Brushed Metal Alloy",
        "specifications": [],
        "short_description": "Minimalist semi-rimless metallic frame offering crisp, lightweight poise.",
        "description": (
            "Demonstration minimalist semi-rimless optical frame crafted with slim metallic rims "
            "and adjustable nose pads for an understated profile."
        ),
        "images": ["asset://slim-metal/1", "asset://slim-metal/2"],
        "alt": "Slim Metal gunmetal semi-rimless eyeglasses beside a pebbled black case",
        "variants": [
            {"name": "Gunmetal", "hex": "#242B33"},
            {"name": "Muted Gold", "hex": "#C6A46A"},
        ],
    },
    {
        "slug": "clear-frame",
        "name": "Clear Frame",
        "category": "eyeglasses",
        "collection_tag": "minimal",
        "frame_type": "full-rim",
        "price_inr": 1299,
        "discount_price_inr": None,
        "stock_count": 20,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Translucent Acetate",
        "specifications": [],
        "short_description": "Airy transparent crystal optical frame finished with subtle metallic core wire.",
        "description": (
            "Demonstration translucent crystal acetate optical frame bringing a light, contemporary "
            "finish with visible metallic temple detailing."
        ),
        "images": ["asset://clear-frame/1", "asset://clear-frame/2"],
        "alt": "Clear Frame transparent crystal optical eyeglasses resting on sunlit limestone",
        "variants": [
            {"name": "Crystal Clear", "hex": "#EAE6DD"},
            {"name": "Warm Champagne", "hex": "#C6A46A"},
        ],
    },
    # --- Sunglasses (4) ---
    {
        "slug": "aviator-pro",
        "name": "Aviator Pro",
        "category": "sunglasses",
        "collection_tag": "classic",
        "frame_type": "aviator",
        "price_inr": 2499,
        "discount_price_inr": None,
        "stock_count": 15,
        "in_stock": True,
        "version": 1,
        "featured": True,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Brushed Metal Alloy",
        "specifications": [],
        "short_description": "Double-bridge brushed metal aviator sunglasses paired with dark tinted lenses.",
        "description": (
            "Demonstration classic double-bridge aviator sunglasses featuring slim metallic temples, "
            "sculpted brow bar, and dark smoke-tinted lenses."
        ),
        "images": ["asset://aviator-pro/1", "asset://aviator-pro/2"],
        "alt": "Aviator Pro champagne-gold and gunmetal double-bridge sunglasses on ivory sandstone",
        "variants": [
            {"name": "Champagne & Charcoal", "hex": "#C6A46A"},
            {"name": "Gunmetal", "hex": "#242B33"},
        ],
    },
    {
        "slug": "urban-shades",
        "name": "Urban Shades",
        "category": "sunglasses",
        "collection_tag": "classic",
        "frame_type": "square",
        "price_inr": 1899,
        "discount_price_inr": None,
        "stock_count": 16,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": False,
        "status": "active",
        "is_demo": True,
        "frame_material": "Sculpted Acetate",
        "specifications": [],
        "short_description": "Contemporary square sunwear silhouette with warm gold temple accents.",
        "description": (
            "Demonstration structured square sunglasses pairing warm tortoiseshell and deep-navy "
            "finishes with subtle metallic hinge detailing."
        ),
        "images": ["asset://urban-shades/1", "asset://urban-shades/2"],
        "alt": "Urban Shades amber tortoiseshell square sunglasses on sunlit travertine",
        "variants": [
            {"name": "Amber Tortoise", "hex": "#7D4E24"},
            {"name": "Deep Navy", "hex": "#101B2D"},
        ],
    },
    {
        "slug": "retro-round",
        "name": "Retro Round",
        "category": "sunglasses",
        "collection_tag": "minimal",
        "frame_type": "round",
        "price_inr": 1699,
        "discount_price_inr": None,
        "stock_count": 11,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Brushed Metal Rim",
        "specifications": [],
        "short_description": "Circular heritage metal sunwear pairing slim gold rims with deep teal tint.",
        "description": (
            "Demonstration vintage-inspired round sunglasses with slender brushed gold-tone rims "
            "and rich dark teal-tinted lenses."
        ),
        "images": ["asset://retro-round/1", "asset://retro-round/2"],
        "alt": "Retro Round gold-metal sunglasses with teal tinted lenses on white marble",
        "variants": [
            {"name": "Gold & Teal", "hex": "#2D8C87"},
            {"name": "Muted Gold", "hex": "#C6A46A"},
        ],
    },
    {
        "slug": "sport-edge",
        "name": "Sport Edge",
        "category": "sunglasses",
        "collection_tag": "classic",
        "frame_type": "semi-rimless",
        "price_inr": 2199,
        "discount_price_inr": None,
        "stock_count": 10,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Lightweight Composite",
        "specifications": [],
        "short_description": "Aerodynamic semi-rimless wrap sunglasses contoured for active outdoor movement.",
        "description": (
            "Demonstration semi-rimless sport wrap sunwear with matte charcoal contours, teal temple "
            "highlights, and wide-coverage tinted lenses."
        ),
        "images": ["asset://sport-edge/1", "asset://sport-edge/2"],
        "alt": "Sport Edge semi-rimless charcoal and deep-teal performance sunglasses on slate and stone",
        "variants": [
            {"name": "Obsidian Charcoal", "hex": "#242B33"},
            {"name": "Teal Trim", "hex": "#2D8C87"},
        ],
    },
    # --- Premium Glasses (4) ---
    {
        "slug": "royal-titanium",
        "name": "Royal Titanium",
        "category": "premium-glasses",
        "collection_tag": "premium-frames",
        "frame_type": "round",
        "price_inr": 4999,
        "discount_price_inr": None,
        "stock_count": 8,
        "in_stock": True,
        "version": 1,
        "featured": True,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Titanium Alloy",
        "specifications": [],
        "short_description": "Signature titanium-inspired optical profile blending matte charcoal rims with champagne temples.",
        "description": (
            "Demonstration flagship Premium Glasses frame showcasing balanced rounded proportions, "
            "brushed champagne temples, and refined dual-tone contrast."
        ),
        "images": ["asset://royal-titanium/1", "asset://royal-titanium/2"],
        "alt": "Royal Titanium charcoal and gold optical frame resting on natural oak tray",
        "variants": [
            {"name": "Charcoal & Gold", "hex": "#C6A46A"},
            {"name": "Slate Titanium", "hex": "#242B33"},
        ],
    },
    {
        "slug": "executive-gold",
        "name": "Executive Gold",
        "category": "premium-glasses",
        "collection_tag": "premium-frames",
        "frame_type": "semi-rimless",
        "price_inr": 5499,
        "discount_price_inr": None,
        "stock_count": 6,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Brushed Gold-Tone Metal",
        "specifications": [],
        "short_description": "Architectural semi-rimless brushed gold-tone frame with deep navy temple tips.",
        "description": (
            "Demonstration formal semi-rimless executive eyewear pairing brushed champagne gold metal "
            "with tailored deep-navy temple tips."
        ),
        "images": ["asset://executive-gold/1", "asset://executive-gold/2"],
        "alt": "Executive Gold brushed champagne gold semi-rimless frame on warm ivory marble pedestal",
        "variants": [
            {"name": "Champagne Gold", "hex": "#C6A46A"},
            {"name": "Navy Tips", "hex": "#101B2D"},
        ],
    },
    {
        "slug": "elite-carbon",
        "name": "Elite Carbon",
        "category": "premium-glasses",
        "collection_tag": "premium-frames",
        "frame_type": "square",
        "price_inr": 5999,
        "discount_price_inr": None,
        "stock_count": 5,
        "in_stock": True,
        "version": 1,
        "featured": False,
        "is_new_arrival": True,
        "status": "active",
        "is_demo": True,
        "frame_material": "Matte Carbon Composite & Alloy",
        "specifications": [],
        "short_description": "Textured matte carbon-look square optical frame engineered for crisp executive poise.",
        "description": (
            "Demonstration architectural square frame featuring dark woven carbon-textured styling "
            "and brushed gunmetal hinge hardware."
        ),
        "images": ["asset://elite-carbon/1", "asset://elite-carbon/2"],
        "alt": "Elite Carbon matte black carbon-composite square optical frame on dark slate and stone",
        "variants": [
            {"name": "Matte Carbon", "hex": "#242B33"},
            {"name": "Brushed Gunmetal", "hex": "#9BA3AE"},
        ],
    },
    {
        "slug": "signature-luxe",
        "name": "Signature Luxe",
        "category": "premium-glasses",
        "collection_tag": "premium-frames",
        "frame_type": "full-rim",
        "price_inr": 4499,
        "discount_price_inr": None,
        "stock_count": 9,
        "in_stock": True,
        "version": 1,
        "featured": True,
        "is_new_arrival": False,
        "status": "active",
        "is_demo": True,
        "frame_material": "Deep Navy Acetate & Gold Metal",
        "specifications": [],
        "short_description": "Sculpted deep-navy acetate front joined by a brushed muted-gold nose bridge.",
        "description": (
            "Demonstration signature luxury frame blending satin deep navy rims with a metallic "
            "muted gold nose bridge and streamlined gold temples."
        ),
        "images": ["asset://signature-luxe/1", "asset://signature-luxe/2"],
        "alt": "Signature Luxe deep navy acetate frame with muted gold bridge on travertine pedestal",
        "variants": [
            {"name": "Deep Navy & Gold", "hex": "#101B2D"},
            {"name": "Muted Gold", "hex": "#C6A46A"},
        ],
    },
]


def apply_client_demo_catalog(db: Database[Any]) -> dict[str, Any]:
    """
    Idempotently archive the legacy 'bluetooth-specs' entry and insert only missing
    client-demonstration products without duplicating or overwriting existing items.
    """
    now = utcnow()
    archive_res = db.products.update_one(
        {"slug": ARCHIVE_TARGET_SLUG},
        {
            "$set": {
                "status": "archived",
                "featured": False,
                "updated_at": now,
            }
        },
    )

    inserted_slugs: list[str] = []
    skipped_slugs: list[str] = []
    for item in CLIENT_DEMO_PRODUCTS:
        res = db.products.update_one(
            {"slug": item["slug"]},
            {
                "$setOnInsert": {
                    **item,
                    "created_at": now,
                    "updated_at": now,
                }
            },
            upsert=True,
        )
        if res.upserted_id is not None:
            inserted_slugs.append(item["slug"])
        else:
            skipped_slugs.append(item["slug"])

    return {
        "archived_matched": archive_res.matched_count,
        "archived_modified": archive_res.modified_count,
        "inserted_count": len(inserted_slugs),
        "inserted_slugs": inserted_slugs,
        "skipped_existing_count": len(skipped_slugs),
        "skipped_existing_slugs": skipped_slugs,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Sync client demonstration catalog (dry-run by default; pass --apply to write)."
    )
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Execute archive + idempotent demo product inserts against MongoDB.",
    )
    args = parser.parse_args(argv)

    if not args.apply:
        print(f"DRY RUN ONLY (no DB changes made): {len(CLIENT_DEMO_PRODUCTS)} demo products prepared.")
        print(f"Would archive slug='{ARCHIVE_TARGET_SLUG}' (status='archived', featured=False).")
        for item in CLIENT_DEMO_PRODUCTS:
            print(f"  - {item['category']}: {item['name']} (₹{item['price_inr']:,}, slug={item['slug']})")
        print("Re-run with --apply after explicit approval to write to MongoDB.")
        return 0

    from app import create_app
    from app.extensions import get_db

    app = create_app()
    with app.app_context():
        db = get_db()
        summary = apply_client_demo_catalog(db)
        print("Client demo catalog sync complete:")
        print(f"  Archived '{ARCHIVE_TARGET_SLUG}': matched={summary['archived_matched']}, modified={summary['archived_modified']}")
        print(f"  Inserted new products: {summary['inserted_count']}")
        print(f"  Preserved existing slugs: {summary['skipped_existing_count']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
