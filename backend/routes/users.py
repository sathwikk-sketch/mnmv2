from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING
from pymongo.errors import DuplicateKeyError
from db import get_db, serialize_doc, utc_now
from utils.audit import log_audit
from utils.auth import (
    ALL_ROLES,
    ROLE_DELIVERY,
    ROLE_KITCHEN,
    ROLE_MASTER,
    hash_password,
    require_auth,
)
from utils.validators import clean_str, parse_object_id, validate_email, validate_indian_mobile

users_bp = Blueprint("admin_users", __name__, url_prefix="/api/admin/users")


@users_bp.get("")
@require_auth([ROLE_MASTER])
def list_users():
    db = get_db()
    kitchen_map = {str(k["_id"]): k["name"] for k in db.kitchens.find({}, {"name": 1})}
    users = list(db.admin_users.find({}).sort("createdAt", ASCENDING))
    result = []
    for u in users:
        s = serialize_doc(u, exclude={"passwordHash"})
        s["assignedKitchenName"] = (
            kitchen_map.get(str(u["assignedKitchenId"]), "")
            if u.get("assignedKitchenId")
            else ""
        )
        result.append(s)
    return jsonify({"users": result})


@users_bp.post("")
@require_auth([ROLE_MASTER])
def create_user():
    db = get_db()
    data = request.get_json(silent=True) or {}

    name = clean_str(data.get("name"), 120)
    email = validate_email(data.get("email"))
    password = clean_str(data.get("password"), 200)
    role = clean_str(data.get("role"), 40)
    phone = clean_str(data.get("phone"), 24)

    if len(name) < 2 or not email:
        return jsonify({"error": "Valid name and email are required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400
    if role not in ALL_ROLES:
        return jsonify({"error": "Invalid role selected."}), 400

    assigned_kitchen_id = None
    if role == ROLE_KITCHEN:
        assigned_kitchen_id = parse_object_id(data.get("assignedKitchenId"))
        if not assigned_kitchen_id or not db.kitchens.find_one({"_id": assigned_kitchen_id}):
            return jsonify({"error": "Kitchen Admin must be assigned to a valid kitchen."}), 400

    now = utc_now()
    doc = {
        "name": name,
        "email": email,
        "passwordHash": hash_password(password),
        "role": role,
        "assignedKitchenId": assigned_kitchen_id,
        "phone": phone,
        "isActive": bool(data.get("isActive", True)),
        "createdAt": now,
        "updatedAt": now,
    }
    try:
        res = db.admin_users.insert_one(doc)
    except DuplicateKeyError:
        return jsonify({"error": "An admin user with this email already exists."}), 409

    doc["_id"] = res.inserted_id

    # Auto-create a linked DeliveryPartner profile if creating a delivery_partner user with valid phone
    if role == ROLE_DELIVERY:
        valid_phone = validate_indian_mobile(phone) or "9000000000"
        db.delivery_partners.insert_one(
            {
                "name": name,
                "phone": valid_phone,
                "vehicleInfo": clean_str(data.get("vehicleInfo"), 120),
                "isActive": doc["isActive"],
                "linkedUserId": doc["_id"],
                "createdAt": now,
                "updatedAt": now,
            }
        )

    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="user.create",
        resource_type="admin_user",
        resource_id=doc["_id"],
        summary=f"Created {role} user '{email}'",
    )
    return jsonify({"user": serialize_doc(doc, exclude={"passwordHash"})}), 201


@users_bp.put("/<user_id>")
@require_auth([ROLE_MASTER])
def update_user(user_id):
    oid = parse_object_id(user_id)
    if not oid:
        return jsonify({"error": "Invalid user ID."}), 400

    db = get_db()
    existing = db.admin_users.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Admin user not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updatedAt": utc_now()}

    if "name" in data:
        name = clean_str(data.get("name"), 120)
        if len(name) < 2:
            return jsonify({"error": "Name must be at least 2 characters."}), 400
        updates["name"] = name

    if "role" in data:
        role = clean_str(data.get("role"), 40)
        if role not in ALL_ROLES:
            return jsonify({"error": "Invalid role."}), 400
        if oid == g.current_user_doc["_id"] and role != ROLE_MASTER:
            return jsonify({"error": "You cannot downgrade your own Master Admin role."}), 400
        updates["role"] = role

    target_role = updates.get("role", existing.get("role"))
    if target_role == ROLE_KITCHEN:
        k_oid = parse_object_id(data.get("assignedKitchenId")) if "assignedKitchenId" in data else existing.get("assignedKitchenId")
        if not k_oid or not db.kitchens.find_one({"_id": k_oid}):
            return jsonify({"error": "Kitchen Admin must be assigned to a valid kitchen."}), 400
        updates["assignedKitchenId"] = k_oid
    elif "role" in data:
        updates["assignedKitchenId"] = None

    if "phone" in data:
        updates["phone"] = clean_str(data.get("phone"), 24)

    if "isActive" in data:
        is_active = bool(data["isActive"])
        if oid == g.current_user_doc["_id"] and not is_active:
            return jsonify({"error": "You cannot deactivate your own active account."}), 400
        updates["isActive"] = is_active

    if data.get("password"):
        pwd = clean_str(data.get("password"), 200)
        if len(pwd) < 8:
            return jsonify({"error": "New password must be at least 8 characters."}), 400
        updates["passwordHash"] = hash_password(pwd)

    db.admin_users.update_one({"_id": oid}, {"$set": updates})
    updated = db.admin_users.find_one({"_id": oid})

    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="user.update",
        resource_type="admin_user",
        resource_id=oid,
        summary=f"Updated user '{updated['email']}' (role={updated['role']}, active={updated['isActive']})",
    )
    return jsonify({"user": serialize_doc(updated, exclude={"passwordHash"})})


@users_bp.delete("/<user_id>")
@require_auth([ROLE_MASTER])
def delete_user(user_id):
    oid = parse_object_id(user_id)
    if not oid:
        return jsonify({"error": "Invalid user ID."}), 400
    if oid == g.current_user_doc["_id"]:
        return jsonify({"error": "You cannot delete your own active account."}), 400

    db = get_db()
    existing = db.admin_users.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "User not found."}), 404

    db.admin_users.delete_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="user.delete",
        resource_type="admin_user",
        resource_id=oid,
        summary=f"Deleted user '{existing['email']}'",
    )
    return jsonify({"ok": True})
