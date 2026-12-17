from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING
from pymongo.errors import DuplicateKeyError
from db import get_db, serialize_doc, utc_now
from utils.audit import log_audit
from utils.auth import ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import clean_str, parse_non_negative_int, parse_object_id

categories_bp = Blueprint("admin_categories", __name__, url_prefix="/api/admin/categories")


@categories_bp.get("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def list_categories():
    db = get_db()
    categories = list(db.categories.find({}).sort([("displayOrder", ASCENDING), ("name", ASCENDING)]))
    result = []
    for cat in categories:
        item_count = db.menu_items.count_documents({"categoryId": cat["_id"]})
        s = serialize_doc(cat)
        s["menuItemCount"] = item_count
        result.append(s)
    return jsonify({"categories": result})


@categories_bp.post("")
@require_auth([ROLE_MASTER])
def create_category():
    data = request.get_json(silent=True) or {}
    name = clean_str(data.get("name"), 80)
    if len(name) < 2:
        return jsonify({"error": "Category name must be at least 2 characters."}), 400

    display_order = parse_non_negative_int(data.get("displayOrder", 0))
    if display_order < 0:
        return jsonify({"error": "Display order must be a non-negative integer."}), 400

    now = utc_now()
    doc = {
        "name": name,
        "image": clean_str(data.get("image"), 400),
        "displayOrder": display_order,
        "isEnabled": bool(data.get("isEnabled", True)),
        "createdAt": now,
        "updatedAt": now,
    }
    db = get_db()
    try:
        res = db.categories.insert_one(doc)
    except DuplicateKeyError:
        return jsonify({"error": f"Category '{name}' already exists."}), 409

    doc["_id"] = res.inserted_id
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="category.create",
        resource_type="category",
        resource_id=doc["_id"],
        summary=f"Created category '{name}'",
    )
    return jsonify({"category": serialize_doc(doc)}), 201


@categories_bp.put("/<category_id>")
@require_auth([ROLE_MASTER])
def update_category(category_id):
    oid = parse_object_id(category_id)
    if not oid:
        return jsonify({"error": "Invalid category ID."}), 400

    db = get_db()
    existing = db.categories.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Category not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updatedAt": utc_now()}

    if "name" in data:
        name = clean_str(data.get("name"), 80)
        if len(name) < 2:
            return jsonify({"error": "Category name must be at least 2 characters."}), 400
        updates["name"] = name
    if "image" in data:
        updates["image"] = clean_str(data.get("image"), 400)
    if "displayOrder" in data:
        order = parse_non_negative_int(data.get("displayOrder"))
        if order < 0:
            return jsonify({"error": "Invalid display order."}), 400
        updates["displayOrder"] = order
    if "isEnabled" in data:
        updates["isEnabled"] = bool(data["isEnabled"])

    try:
        db.categories.update_one({"_id": oid}, {"$set": updates})
    except DuplicateKeyError:
        return jsonify({"error": "Another category already uses this name."}), 409

    updated = db.categories.find_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="category.update",
        resource_type="category",
        resource_id=oid,
        summary=f"Updated category '{updated['name']}'",
    )
    return jsonify({"category": serialize_doc(updated)})


@categories_bp.delete("/<category_id>")
@require_auth([ROLE_MASTER])
def delete_category(category_id):
    oid = parse_object_id(category_id)
    if not oid:
        return jsonify({"error": "Invalid category ID."}), 400

    db = get_db()
    existing = db.categories.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Category not found."}), 404

    linked_count = db.menu_items.count_documents({"categoryId": oid})
    if linked_count > 0:
        return (
            jsonify(
                {
                    "error": f"Cannot delete '{existing['name']}' because {linked_count} menu item(s) still belong to it. Disable it or reassign items first."
                }
            ),
            409,
        )

    db.categories.delete_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="category.delete",
        resource_type="category",
        resource_id=oid,
        summary=f"Deleted category '{existing['name']}'",
    )
    return jsonify({"ok": True})
