from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING
from db import get_db, serialize_doc, serialize_list, utc_now
from utils.audit import log_audit
from utils.auth import ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import clean_str, parse_object_id

kitchens_bp = Blueprint("admin_kitchens", __name__, url_prefix="/api/admin/kitchens")


@kitchens_bp.get("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def list_kitchens():
    db = get_db()
    user = g.current_user_doc
    query = {}
    if user.get("role") == ROLE_KITCHEN:
        query["_id"] = user.get("assignedKitchenId")

    kitchens = list(db.kitchens.find(query).sort("name", ASCENDING))
    result = []
    for k in kitchens:
        item_count = db.menu_items.count_documents({"kitchenId": k["_id"]})
        serialized = serialize_doc(k)
        serialized["menuItemCount"] = item_count
        result.append(serialized)
    return jsonify({"kitchens": result})


@kitchens_bp.post("")
@require_auth([ROLE_MASTER])
def create_kitchen():
    data = request.get_json(silent=True) or {}
    name = clean_str(data.get("name"), 120)
    if len(name) < 2:
        return jsonify({"error": "Kitchen name must be at least 2 characters."}), 400

    try:
        delivery_radius = float(data.get("deliveryRadiusKm", 5) or 5)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid delivery radius."}), 400

    now = utc_now()
    doc = {
        "name": name,
        "description": clean_str(data.get("description"), 400),
        "image": clean_str(data.get("image"), 400),
        "ownerName": clean_str(data.get("ownerName"), 120),
        "phone": clean_str(data.get("phone"), 30),
        "address": clean_str(data.get("address"), 300),
        "serviceArea": clean_str(data.get("serviceArea"), 200),
        "deliveryRadiusKm": max(0.5, delivery_radius),
        "operatingHours": clean_str(data.get("operatingHours"), 80) or "10 PM – 6 AM",
        "isOpen": bool(data.get("isOpen", True)),
        "isPaused": bool(data.get("isPaused", False)),
        "isActive": bool(data.get("isActive", True)),
        "createdAt": now,
        "updatedAt": now,
    }
    db = get_db()
    res = db.kitchens.insert_one(doc)
    doc["_id"] = res.inserted_id

    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="kitchen.create",
        resource_type="kitchen",
        resource_id=doc["_id"],
        summary=f"Created kitchen '{name}'",
    )
    return jsonify({"kitchen": serialize_doc(doc)}), 201


@kitchens_bp.put("/<kitchen_id>")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def update_kitchen(kitchen_id):
    oid = parse_object_id(kitchen_id)
    if not oid:
        return jsonify({"error": "Invalid kitchen ID."}), 400

    user = g.current_user_doc
    if user.get("role") == ROLE_KITCHEN and user.get("assignedKitchenId") != oid:
        return jsonify({"error": "You can only update your assigned kitchen."}), 403

    db = get_db()
    existing = db.kitchens.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Kitchen not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updatedAt": utc_now()}

    if user.get("role") == ROLE_MASTER:
        if "name" in data:
            name = clean_str(data.get("name"), 120)
            if len(name) < 2:
                return jsonify({"error": "Kitchen name must be at least 2 characters."}), 400
            updates["name"] = name
        for field, max_len in [
            ("description", 400),
            ("image", 400),
            ("ownerName", 120),
            ("phone", 30),
            ("address", 300),
            ("serviceArea", 200),
            ("operatingHours", 80),
        ]:
            if field in data:
                updates[field] = clean_str(data.get(field), max_len)
        if "deliveryRadiusKm" in data:
            try:
                updates["deliveryRadiusKm"] = max(0.5, float(data["deliveryRadiusKm"]))
            except (TypeError, ValueError):
                return jsonify({"error": "Invalid delivery radius."}), 400
        if "isActive" in data:
            updates["isActive"] = bool(data["isActive"])

    # Both Master Admin and assigned Kitchen Admin can toggle open/pause/hours
    if "isOpen" in data:
        updates["isOpen"] = bool(data["isOpen"])
    if "isPaused" in data:
        updates["isPaused"] = bool(data["isPaused"])
    if "operatingHours" in data and user.get("role") == ROLE_KITCHEN:
        updates["operatingHours"] = clean_str(data.get("operatingHours"), 80)

    db.kitchens.update_one({"_id": oid}, {"$set": updates})
    updated = db.kitchens.find_one({"_id": oid})

    log_audit(
        db,
        actor_user_doc=user,
        action="kitchen.update",
        resource_type="kitchen",
        resource_id=oid,
        summary=f"Updated kitchen '{updated['name']}'",
        metadata={"fields": list(updates.keys())},
    )
    return jsonify({"kitchen": serialize_doc(updated)})


@kitchens_bp.delete("/<kitchen_id>")
@require_auth([ROLE_MASTER])
def delete_or_deactivate_kitchen(kitchen_id):
    oid = parse_object_id(kitchen_id)
    if not oid:
        return jsonify({"error": "Invalid kitchen ID."}), 400

    db = get_db()
    existing = db.kitchens.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Kitchen not found."}), 404

    # Check if historical order items or menu items exist; never destroy order history
    has_orders = db.order_items.find_one({"kitchenId": oid}, {"_id": 1})
    has_items = db.menu_items.find_one({"kitchenId": oid}, {"_id": 1})

    if has_orders or has_items:
        db.kitchens.update_one(
            {"_id": oid},
            {"$set": {"isActive": False, "isOpen": False, "updatedAt": utc_now()}},
        )
        log_audit(
            db,
            actor_user_doc=g.current_user_doc,
            action="kitchen.deactivate",
            resource_type="kitchen",
            resource_id=oid,
            summary=f"Deactivated kitchen '{existing['name']}' (historical records preserved)",
        )
        return jsonify(
            {
                "mode": "deactivated",
                "message": "Kitchen deactivated to preserve existing menu and historical order records.",
            }
        )

    db.kitchens.delete_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="kitchen.delete",
        resource_type="kitchen",
        resource_id=oid,
        summary=f"Deleted unused kitchen '{existing['name']}'",
    )
    return jsonify({"mode": "deleted", "message": "Kitchen deleted."})
