"""
Protected CLI setup script for Midnight Monk v2.

Usage:
  .venv/bin/python seed.py
  .venv/bin/python seed.py --with-sample-catalog

Reads SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, and SEED_ADMIN_PASSWORD from backend/.env
(or --name / --email / --password CLI flags). Never auto-runs on web server boot.
"""

import argparse
import os
from config import Config
from db import ensure_indexes, get_db, utc_now
from utils.auth import ROLE_MASTER, hash_password
from utils.validators import validate_email


SAMPLE_KITCHENS = [
    {
        "name": "Midnight Monk Central Kitchen (Sample)",
        "description": "Main late-night comfort meals, tandoor, and biryani kitchen.",
        "image": "/images/about-kitchen.webp",
        "ownerName": "Kitchen Lead",
        "phone": "9000000001",
        "address": "Replace with confirmed kitchen address",
        "serviceArea": "Replace with confirmed service zone",
        "deliveryRadiusKm": 5.0,
        "operatingHours": "10 PM – 6 AM",
        "isOpen": True,
        "isPaused": False,
        "isActive": True,
    },
    {
        "name": "After-Hours Grill & Brew (Sample)",
        "description": "Late-night smash burgers, wraps, fries, and brewed beverages.",
        "image": "/images/fastfood-smash-burger.webp",
        "ownerName": "Grill Lead",
        "phone": "9000000002",
        "address": "Replace with confirmed kitchen address",
        "serviceArea": "Replace with confirmed service zone",
        "deliveryRadiusKm": 4.0,
        "operatingHours": "10 PM – 6 AM",
        "isOpen": True,
        "isPaused": False,
        "isActive": True,
    },
]

SAMPLE_CATEGORIES = [
    {"name": "Meals", "displayOrder": 1, "isEnabled": True, "image": "/images/meal-butter-chicken.webp"},
    {"name": "Rice & Bowls", "displayOrder": 2, "isEnabled": True, "image": "/images/bowl-hyderabadi-biryani.webp"},
    {"name": "Snacks", "displayOrder": 3, "isEnabled": True, "image": "/images/snack-masala-fries.webp"},
    {"name": "Fast Food", "displayOrder": 4, "isEnabled": True, "image": "/images/fastfood-smash-burger.webp"},
    {"name": "Beverages", "displayOrder": 5, "isEnabled": True, "image": "/images/bev-masala-chai.webp"},
]

SAMPLE_MENU_ITEMS = [
    {
        "kitchenIndex": 0,
        "category": "Meals",
        "name": "Butter Chicken & Garlic Naan Combo",
        "description": "Slow-simmered tomato-fenugreek chicken curry paired with two charred tandoori garlic naans and pickled onions.",
        "image": "/images/meal-butter-chicken.webp",
        "sellingPrice": 249,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": False,
        "prepTimeMinutes": 22,
        "isFeatured": True,
        "displayOrder": 1,
    },
    {
        "kitchenIndex": 0,
        "category": "Meals",
        "name": "After-Hours Comfort Thali",
        "description": "Homestyle yellow tadka dal, seasonal paneer sabzi, steamed jeera rice, three tawa rotis, and cucumber raita.",
        "image": "/images/meal-homestyle-thali.webp",
        "sellingPrice": 199,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 20,
        "isFeatured": True,
        "displayOrder": 2,
    },
    {
        "kitchenIndex": 0,
        "category": "Rice & Bowls",
        "name": "Hyderabadi Dum Biryani Bowl",
        "description": "Long-grain saffron basmati layered with spiced marinated protein, crisp birista onions, mint, and cooling burhani raita.",
        "image": "/images/bowl-hyderabadi-biryani.webp",
        "sellingPrice": 229,
        "discountedPrice": None,
        "available": True,
        "stockCount": 18,
        "lowStockThreshold": 5,
        "isVeg": False,
        "prepTimeMinutes": 18,
        "isFeatured": True,
        "displayOrder": 3,
    },
    {
        "kitchenIndex": 0,
        "category": "Rice & Bowls",
        "name": "Wok Chilli Garlic Fried Rice",
        "description": "High-flame wok-tossed rice with roasted garlic, crushed red chillies, spring onion greens, and smoky soy glaze.",
        "image": "/images/bowl-chilli-garlic-rice.webp",
        "sellingPrice": 169,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 15,
        "isFeatured": False,
        "displayOrder": 4,
    },
    {
        "kitchenIndex": 1,
        "category": "Snacks",
        "name": "Peri-Peri Masala Fries",
        "description": "Thick-cut skin-on fries tossed in house-ground spice dust, served hot with roasted garlic dip.",
        "image": "/images/snack-masala-fries.webp",
        "sellingPrice": 119,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 12,
        "isFeatured": False,
        "displayOrder": 5,
    },
    {
        "kitchenIndex": 0,
        "category": "Snacks",
        "name": "Charred Paneer Tikka Bites",
        "description": "Smoky tandoor-roasted cottage cheese cubes with bell peppers, mint-coriander chutney, and masala onion rings.",
        "image": "/images/snack-paneer-tikka-rolls.webp",
        "sellingPrice": 179,
        "discountedPrice": None,
        "available": False,
        "stockCount": 0,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 20,
        "isFeatured": False,
        "displayOrder": 6,
    },
    {
        "kitchenIndex": 1,
        "category": "Fast Food",
        "name": "Double Seared Smash Burger",
        "description": "Two lacy-edged spiced patties with melted cheddar, caramelized onions, house burger sauce, and toasted brioche.",
        "image": "/images/fastfood-smash-burger.webp",
        "sellingPrice": 189,
        "discountedPrice": None,
        "available": True,
        "stockCount": 14,
        "lowStockThreshold": 4,
        "isVeg": False,
        "prepTimeMinutes": 16,
        "isFeatured": True,
        "displayOrder": 7,
    },
    {
        "kitchenIndex": 1,
        "category": "Fast Food",
        "name": "Toasted Pepperoni & Herb Wrap",
        "description": "Griddled flatbread packed with spiced roasted fillings, crisp greens, and smoky chipotle drizzle.",
        "image": "/images/fastfood-loaded-wrap.webp",
        "sellingPrice": 149,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": False,
        "prepTimeMinutes": 14,
        "isFeatured": False,
        "displayOrder": 8,
    },
    {
        "kitchenIndex": 1,
        "category": "Beverages",
        "name": "Midnight Kulhad Masala Chai",
        "description": "Freshly brewed Assam tea simmered with crushed cardamom, ginger, and whole spices, packed hot for late-night study or work.",
        "image": "/images/bev-masala-chai.webp",
        "sellingPrice": 59,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 8,
        "isFeatured": False,
        "displayOrder": 9,
    },
    {
        "kitchenIndex": 1,
        "category": "Beverages",
        "name": "House Cold Brew Coffee",
        "description": "18-hour steeped dark roast served chilled over ice with a balanced touch of milk and cane syrup.",
        "image": "/images/bev-cold-coffee.webp",
        "sellingPrice": 109,
        "discountedPrice": None,
        "available": True,
        "stockCount": None,
        "lowStockThreshold": 5,
        "isVeg": True,
        "prepTimeMinutes": 6,
        "isFeatured": False,
        "displayOrder": 10,
    },
]


def main():
    parser = argparse.ArgumentParser(description="Seed Midnight Monk Master Admin and initial DB setup.")
    parser.add_argument("--name", default=os.getenv("SEED_ADMIN_NAME", "Master Admin"))
    parser.add_argument("--email", default=os.getenv("SEED_ADMIN_EMAIL", ""))
    parser.add_argument("--password", default=os.getenv("SEED_ADMIN_PASSWORD", ""))
    parser.add_argument("--with-sample-catalog", action="store_true")
    args = parser.parse_args()

    Config.validate()
    email = validate_email(args.email)
    password = (args.password or "").strip()

    if not email:
        raise SystemExit("Error: Provide a valid admin email via SEED_ADMIN_EMAIL or --email.")
    if len(password) < 8 or password == "ReplaceWithStrongPassword123!":
        raise SystemExit(
            "Error: Provide a strong admin password (8+ chars, non-placeholder) via SEED_ADMIN_PASSWORD or --password."
        )

    db = get_db()
    ensure_indexes(db)
    now = utc_now()

    existing_admin = db.admin_users.find_one({"email": email})
    if existing_admin:
        print(f"[seed] Master Admin '{email}' already exists (id={existing_admin['_id']}).")
    else:
        res = db.admin_users.insert_one(
            {
                "name": args.name.strip() or "Master Admin",
                "email": email,
                "passwordHash": hash_password(password),
                "role": ROLE_MASTER,
                "assignedKitchenId": None,
                "phone": "",
                "isActive": True,
                "createdAt": now,
                "updatedAt": now,
            }
        )
        print(f"[seed] Created Master Admin '{email}' (id={res.inserted_id}).")

    if not db.business_settings.find_one({"_key": "singleton"}):
        db.business_settings.insert_one(
            {
                "_key": "singleton",
                "businessName": "Midnight Monk",
                "logoUrl": "",
                "whatsappNumber": "91XXXXXXXXXX",
                "contactNumber": "",
                "businessEmail": "",
                "operatingHours": "10 PM – 6 AM",
                "deliveryAreas": "Selected Neighbourhood Zones (Configure in Admin Settings)",
                "deliveryFee": 0,
                "minOrderValue": 0,
                "cashOnDeliveryEnabled": True,
                "upiEnabled": True,
                "upiInstructions": "UPI payment instructions are confirmed directly on WhatsApp after item availability is verified.",
                "announcement": "Sample starter catalog loaded — update kitchen details, prices, and WhatsApp number in /admin.",
                "isTemporarilyClosed": False,
                "closureNotice": "",
                "updatedAt": now,
            }
        )
        print("[seed] Initialized default BusinessSettings.")

    if args.with_sample_catalog:
        if db.kitchens.count_documents({}) == 0:
            kitchen_ids = []
            for k in SAMPLE_KITCHENS:
                res = db.kitchens.insert_one({**k, "createdAt": now, "updatedAt": now})
                kitchen_ids.append(res.inserted_id)
            print(f"[seed] Inserted {len(kitchen_ids)} sample kitchens.")
        else:
            kitchen_ids = [k["_id"] for k in db.kitchens.find({}).sort("createdAt", 1)]

        category_map = {}
        for cat in SAMPLE_CATEGORIES:
            existing_cat = db.categories.find_one({"name": cat["name"]})
            if existing_cat:
                category_map[cat["name"]] = existing_cat["_id"]
            else:
                res = db.categories.insert_one({**cat, "createdAt": now, "updatedAt": now})
                category_map[cat["name"]] = res.inserted_id
        print(f"[seed] Ensured {len(category_map)} categories.")

        if db.menu_items.count_documents({}) == 0 and kitchen_ids:
            inserted_items = 0
            for item in SAMPLE_MENU_ITEMS:
                k_idx = min(item["kitchenIndex"], len(kitchen_ids) - 1)
                doc = {
                    "kitchenId": kitchen_ids[k_idx],
                    "categoryId": category_map[item["category"]],
                    "name": item["name"],
                    "description": item["description"],
                    "image": item["image"],
                    "sellingPrice": item["sellingPrice"],
                    "discountedPrice": item["discountedPrice"],
                    "available": item["available"],
                    "stockCount": item["stockCount"],
                    "lowStockThreshold": item["lowStockThreshold"],
                    "isVeg": item["isVeg"],
                    "prepTimeMinutes": item["prepTimeMinutes"],
                    "isFeatured": item["isFeatured"],
                    "displayOrder": item["displayOrder"],
                    "createdAt": now,
                    "updatedAt": now,
                }
                db.menu_items.insert_one(doc)
                inserted_items += 1
            print(f"[seed] Inserted {inserted_items} sample menu items.")


if __name__ == "__main__":
    main()
