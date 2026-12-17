from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING
from db import get_db, serialize_doc, utc_now
from utils.audit import log_audit
from utils.auth import ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import (
    clean_str,
    parse_non_negative_int,
    parse_object_id,
    parse_price,
)

menu_bp = Blueprint("admin_menu", __name__, url_prefix="/api/admin/menu")


@menu_bp.get("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def list_menu_items():
    db = get_db()
    user = g.current_user_doc
    query = {}

    if user.get("role") == ROLE_KITCHEN:
        query["kitchenId"] = user.get("assignedKitchenId")
    elif request.args.get("kitchenId"):
        k_oid = parse_object_id(request.args.get("kitchenId"))
        if k_oid:
            query["kitchenId"] = k_oid

    if request.args.get("categoryId"):
        c_oid = parse_object_id(request.args.get("categoryId"))
        if c_oid:
            query["categoryId"] = c_oid

    kitchens = {str(k["_id"]): k["name"] for k in db.kitchens.find({}, {"name": 1})}
    categories = {str(c["_id"]): c["name"] for c in db.categories.find({}, {"name": 1})}

    items = list(db.menu_items.find(query).sort([("displayOrder", ASCENDING), ("name", ASCENDING)]))
    result = []
    for item in items:
        s = serialize_doc(item)
        s["kitchenName"] = kitchens.get(str(item.get("kitchenId")), "Unknown Kitchen")
        s["categoryName"] = categories.get(str(item.get("categoryId")), "Uncategorized")
        result.append(s)

    return jsonify({"items": result})


@menu_bp.post("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def create_menu_item():
    db = get_db()
    user = g.current_user_doc
    data = request.get_json(silent=True) or {}

    name = clean_str(data.get("name"), 140)
    if len(name) < 2:
        return jsonify({"error": "Dish name must be at least 2 characters."}), 400

    kitchen_id = (
        user.get("assignedKitchenId")
        if user.get("role") == ROLE_KITCHEN
        else parse_object_id(data.get("kitchenId"))
    )
    if not kitchen_id or not db.kitchens.find_one({"_id": kitchen_id}):
        return jsonify({"error": "Valid kitchen selection is required."}), 400

    category_id = parse_object_id(data.get("categoryId"))
    if not category_id or not db.categories.find_one({"_id": category_id}):
        return jsonify({"error": "Valid category selection is required."}), 400

    selling_price = parse_price(data.get("sellingPrice"))
    if selling_price <= 0:
        return jsonify({"error": "Selling price must be greater than 0."}), 400

    discounted_price = parse_price(data.get("discountedPrice"), allow_none=True)
    if discounted_price is not None and (discounted_price <= 0 or discounted_price >= selling_price):
        return (
            jsonify({"error": "Discounted price must be positive and lower than selling price."}),
            400,
        )

    stock_count = parse_non_negative_int(data.get("stockCount"), allow_none=True)
    if stock_count is not None and stock_count < 0:
        return jsonify({"error": "Stock count must be zero or positive."}), 400

    low_stock_threshold = parse_non_negative_int(data.get("lowStockThreshold", 5))
    prep_time = parse_non_negative_int(data.get("prepTimeMinutes", 20))
    display_order = parse_non_negative_int(data.get("displayOrder", 0))

    now = utc_now()
    doc = {
        "kitchenId": kitchen_id,
        "categoryId": category_id,
        "name": name,
        "description": clean_str(data.get("description"), 500),
        "image": clean_str(data.get("image"), 400) or "/images/meal-butter-chicken.webp",
        "sellingPrice": selling_price,
        "discountedPrice": discounted_price,
        "available": bool(data.get("available", True)),
        "stockCount": stock_count,
        "lowStockThreshold": max(0, low_stock_threshold),
        "isVeg": bool(data.get("isVeg", False)),
        "prepTimeMinutes": max(5, prep_time if prep_time >= 0 else 20),
        "isFeatured": bool(data.get("isFeatured", False)),
        "displayOrder": max(0, display_order),
        "createdAt": now,
        "updatedAt": now,
    }
    res = db.menu_items.insert_one(doc)
    doc["_id"] = res.inserted_id

    log_audit(
        db,
        actor_user_doc=user,
        action="menu.create",
        resource_type="menu_item",
        resource_id=doc["_id"],
        summary=f"Added menu item '{name}' at INR {selling_price}",
    )
    return jsonify({"item": serialize_doc(doc)}), 201


@menu_bp.put("/<item_id>")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def update_menu_item(item_id):
    oid = parse_object_id(item_id)
    if not oid:
        return jsonify({"error": "Invalid menu item ID."}), 400

    db = get_db()
    user = g.current_user_doc
    existing = db.menu_items.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Menu item not found."}), 404

    if user.get("role") == ROLE_KITCHEN and existing.get("kitchenId") != user.get("assignedKitchenId"):
        return jsonify({"error": "You can only edit menu items for your assigned kitchen."}), 403

    data = request.get_json(silent=True) or {}
    updates = {"updatedAt": utc_now()}

    if "name" in data:
        name = clean_str(data.get("name"), 140)
        if len(name) < 2:
            return jsonify({"error": "Dish name must be at least 2 characters."}), 400
        updates["name"] = name
    if "description" in data:
        updates["description"] = clean_str(data.get("description"), 500)
    if "image" in data:
        updates["image"] = clean_str(data.get("image"), 400) or existing.get("image", "")
    if "kitchenId" in data and user.get("role") == ROLE_MASTER:
        k_oid = parse_object_id(data.get("kitchenId"))
        if not k_oid or not db.kitchens.find_one({"_id": k_oid}):
            return jsonify({"error": "Invalid kitchen selected."}), 400
        updates["kitchenId"] = k_oid
    if "categoryId" in data:
        c_oid = parse_object_id(data.get("categoryId"))
        if not c_oid or not db.categories.find_one({"_id": c_oid}):
            return jsonify({"error": "Invalid category selected."}), 400
        updates["categoryId"] = c_oid

    new_selling = existing.get("sellingPrice")
    if "sellingPrice" in data:
        new_selling = parse_price(data.get("sellingPrice"))
        if new_selling <= 0:
            return jsonify({"error": "Selling price must be greater than 0."}), 400
        updates["sellingPrice"] = new_selling

    if "discountedPrice" in data:
        disc = parse_price(data.get("discountedPrice"), allow_none=True)
        if disc is not None and (disc <= 0 or disc >= new_selling):
            return (
                jsonify({"error": "Discounted price must be positive and lower than selling price."}),
                400,
            )
        updates["discountedPrice"] = disc

    if "stockCount" in data:
        stock = parse_non_negative_int(data.get("stockCount"), allow_none=True)
        if stock is not None and stock < 0:
            return jsonify({"error": "Stock count cannot be negative."}), 400
        updates["stockCount"] = stock

    if "lowStockThreshold" in data:
        thresh = parse_non_negative_int(data.get("lowStockThreshold"))
        if thresh >= 0:
            updates["lowStockThreshold"] = thresh

    if "prepTimeMinutes" in data:
        prep = parse_non_negative_int(data.get("prepTimeMinutes"))
        if prep >= 1:
            updates["prepTimeMinutes"] = prep

    if "displayOrder" in data:
        order = parse_non_negative_int(data.get("displayOrder"))
        if order >= 0:
            updates["displayOrder"] = order

    for flag in ("available", "isVeg", "isFeatured"):
        if flag in data:
            updates[flag] = bool(data[flag])

    db.menu_items.update_one({"_id": oid}, {"$set": updates})
    updated = db.menu_items.find_one({"_id": oid})

    price_changed = (
        updated.get("sellingPrice") != existing.get("sellingPrice")
        or updated.get("discountedPrice") != existing.get("discountedPrice")
    )
    availability_changed = updated.get("available") != existing.get("available")

    action = "menu.update"
    if price_changed:
        action = "menu.price_update"
    elif availability_changed:
        action = "menu.availability_update"

    log_audit(
        db,
        actor_user_doc=user,
        action=action,
        resource_type="menu_item",
        resource_id=oid,
        summary=f"Updated '{updated['name']}' (INR {updated['sellingPrice']}, available={updated['available']})",
        metadata={
            "oldSellingPrice": existing.get("sellingPrice"),
            "newSellingPrice": updated.get("sellingPrice"),
            "oldAvailable": existing.get("available"),
            "newAvailable": updated.get("available"),
        },
    )
    return jsonify({"item": serialize_doc(updated)})


@menu_bp.post("/bulk-price")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def bulk_price_update():
    db = get_db()
    user = g.current_user_doc
    data = request.get_json(silent=True) or {}

    mode = data.get("mode")  # "percent" or "fixed"
    try:
        amount = float(data.get("amount", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid price adjustment amount."}), 400

    if mode not in ("percent", "fixed") or amount == 0:
        return jsonify({"error": "Specify mode ('percent' or 'fixed') and non-zero amount."}), 400

    item_ids = [parse_object_id(x) for x in (data.get("itemIds") or [])]
    item_ids = [x for x in item_ids if x]
    if not item_ids:
        return jsonify({"error": "Select at least one menu item."}), 400

    query = {"_id": {"$in": item_ids}}
    if user.get("role") == ROLE_KITCHEN:
        query["kitchenId"] = user.get("assignedKitchenId")

    target_items = list(db.menu_items.find(query))
    if not target_items:
        return jsonify({"error": "No permitted menu items found for update."}), 404

    updated_count = 0
    now = utc_now()
    for item in target_items:
        old_price = float(item.get("sellingPrice", 0))
        if mode == "percent":
            new_price = round(old_price * (1 + amount / 100.0))
        else:
            new_price = round(old_price + amount)
        new_price = max(1, new_price)

        updates = {"sellingPrice": new_price, "updatedAt": now}
        if item.get("discountedPrice") is not None and float(item["discountedPrice"]) >= new_price:
            updates["discountedPrice"] = None

        db.menu_items.update_one({"_id": item["_id"]}, {"$set": updates})
        updated_count += 1

    log_audit(
        db,
        actor_user_doc=user,
        action="menu.bulk_price_update",
        resource_type="menu_item",
        summary=f"Bulk updated prices ({mode}: {amount}) for {updated_count} item(s)",
        metadata={"mode": mode, "amount": amount, "count": updated_count},
    )
    return jsonify({"updatedCount": updated_count})


@menu_bp.delete("/<item_id>")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def delete_menu_item(item_id):
    oid = parse_object_id(item_id)
    if not oid:
        return jsonify({"error": "Invalid menu item ID."}), 400

    db = get_db()
    user = g.current_user_doc
    existing = db.menu_items.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Menu item not found."}), 404

    if user.get("role") == ROLE_KITCHEN and existing.get("kitchenId") != user.get("assignedKitchenId"):
        return jsonify({"error": "You can only delete items from your assigned kitchen."}), 403

    db.menu_items.delete_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=user,
        action="menu.delete",
        resource_type="menu_item",
        resource_id=oid,
        summary=f"Deleted menu item '{existing['name']}'",
    )
    return jsonify({"ok": True})
