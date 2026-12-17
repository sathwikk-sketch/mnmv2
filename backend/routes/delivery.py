from flask import Blueprint, g, jsonify, request
from pymongo import ASCENDING
from db import get_db, serialize_doc, utc_now
from utils.audit import log_audit
from utils.auth import ROLE_DELIVERY, ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import clean_str, parse_object_id, validate_indian_mobile

delivery_bp = Blueprint("admin_delivery", __name__, url_prefix="/api/admin/delivery-partners")


@delivery_bp.get("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY])
def list_partners():
    db = get_db()
    user = g.current_user_doc
    query = {}
    if user.get("role") == ROLE_DELIVERY:
        query["linkedUserId"] = user["_id"]

    partners = list(db.delivery_partners.find(query).sort("name", ASCENDING))
    result = []
    for p in partners:
        assigned_count = db.orders.count_documents(
            {"deliveryPartnerId": p["_id"], "status": {"$nin": ["Delivered", "Cancelled"]}}
        )
        s = serialize_doc(p)
        s["activeDeliveriesCount"] = assigned_count
        result.append(s)
    return jsonify({"partners": result})


@delivery_bp.post("")
@require_auth([ROLE_MASTER])
def create_partner():
    data = request.get_json(silent=True) or {}
    name = clean_str(data.get("name"), 120)
    phone = validate_indian_mobile(data.get("phone"))
    if len(name) < 2 or not phone:
        return jsonify({"error": "Partner name and valid 10-digit mobile number are required."}), 400

    db = get_db()
    linked_user_id = parse_object_id(data.get("linkedUserId"))
    if linked_user_id and not db.admin_users.find_one({"_id": linked_user_id, "role": ROLE_DELIVERY}):
        return jsonify({"error": "Linked user must be an existing Delivery Partner account."}), 400

    now = utc_now()
    doc = {
        "name": name,
        "phone": phone,
        "vehicleInfo": clean_str(data.get("vehicleInfo"), 120),
        "isActive": bool(data.get("isActive", True)),
        "linkedUserId": linked_user_id,
        "createdAt": now,
        "updatedAt": now,
    }
    res = db.delivery_partners.insert_one(doc)
    doc["_id"] = res.inserted_id

    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="delivery_partner.create",
        resource_type="delivery_partner",
        resource_id=doc["_id"],
        summary=f"Created delivery partner '{name}'",
    )
    return jsonify({"partner": serialize_doc(doc)}), 201


@delivery_bp.put("/<partner_id>")
@require_auth([ROLE_MASTER])
def update_partner(partner_id):
    oid = parse_object_id(partner_id)
    if not oid:
        return jsonify({"error": "Invalid partner ID."}), 400

    db = get_db()
    existing = db.delivery_partners.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Delivery partner not found."}), 404

    data = request.get_json(silent=True) or {}
    updates = {"updatedAt": utc_now()}

    if "name" in data:
        name = clean_str(data.get("name"), 120)
        if len(name) < 2:
            return jsonify({"error": "Name must be at least 2 characters."}), 400
        updates["name"] = name
    if "phone" in data:
        phone = validate_indian_mobile(data.get("phone"))
        if not phone:
            return jsonify({"error": "Valid 10-digit mobile number required."}), 400
        updates["phone"] = phone
    if "vehicleInfo" in data:
        updates["vehicleInfo"] = clean_str(data.get("vehicleInfo"), 120)
    if "isActive" in data:
        updates["isActive"] = bool(data["isActive"])
    if "linkedUserId" in data:
        if data["linkedUserId"]:
            u_oid = parse_object_id(data["linkedUserId"])
            if not u_oid or not db.admin_users.find_one({"_id": u_oid, "role": ROLE_DELIVERY}):
                return jsonify({"error": "Linked user must have role 'delivery_partner'."}), 400
            updates["linkedUserId"] = u_oid
        else:
            updates["linkedUserId"] = None

    db.delivery_partners.update_one({"_id": oid}, {"$set": updates})
    updated = db.delivery_partners.find_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="delivery_partner.update",
        resource_type="delivery_partner",
        resource_id=oid,
        summary=f"Updated delivery partner '{updated['name']}'",
    )
    return jsonify({"partner": serialize_doc(updated)})


@delivery_bp.delete("/<partner_id>")
@require_auth([ROLE_MASTER])
def delete_partner(partner_id):
    oid = parse_object_id(partner_id)
    if not oid:
        return jsonify({"error": "Invalid partner ID."}), 400

    db = get_db()
    existing = db.delivery_partners.find_one({"_id": oid})
    if not existing:
        return jsonify({"error": "Delivery partner not found."}), 404

    has_orders = db.orders.find_one({"deliveryPartnerId": oid}, {"_id": 1})
    if has_orders:
        db.delivery_partners.update_one(
            {"_id": oid}, {"$set": {"isActive": False, "updatedAt": utc_now()}}
        )
        log_audit(
            db,
            actor_user_doc=g.current_user_doc,
            action="delivery_partner.deactivate",
            resource_type="delivery_partner",
            resource_id=oid,
            summary=f"Deactivated delivery partner '{existing['name']}'",
        )
        return jsonify({"mode": "deactivated"})

    db.delivery_partners.delete_one({"_id": oid})
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="delivery_partner.delete",
        resource_type="delivery_partner",
        resource_id=oid,
        summary=f"Deleted delivery partner '{existing['name']}'",
    )
    return jsonify({"mode": "deleted"})
