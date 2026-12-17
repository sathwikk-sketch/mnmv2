from flask import Blueprint, g, jsonify, request
from db import get_db, serialize_doc, utc_now
from routes.public import _get_public_settings
from utils.audit import log_audit
from utils.auth import ROLE_MASTER, require_auth
from utils.validators import clean_str, parse_price, validate_indian_whatsapp_number

settings_bp = Blueprint("admin_settings", __name__, url_prefix="/api/admin/settings")


@settings_bp.get("")
@require_auth([ROLE_MASTER])
def get_settings():
    db = get_db()
    return jsonify({"settings": _get_public_settings(db)})


@settings_bp.put("")
@require_auth([ROLE_MASTER])
def update_settings():
    db = get_db()
    data = request.get_json(silent=True) or {}

    business_name = clean_str(data.get("businessName"), 120) or "Midnight Monk"
    whatsapp_raw = clean_str(data.get("whatsappNumber"), 30)
    validated_wa = validate_indian_whatsapp_number(whatsapp_raw)
    if not validated_wa:
        return (
            jsonify(
                {
                    "error": (
                        "Enter a valid Indian WhatsApp number: country code 91 followed by a "
                        "10-digit mobile number starting with 6-9 (12 digits total, e.g. 919876543210)."
                    )
                }
            ),
            400,
        )

    delivery_fee = parse_price(data.get("deliveryFee", 0))
    min_order = parse_price(data.get("minOrderValue", 0))
    if delivery_fee < 0 or min_order < 0:
        return jsonify({"error": "Delivery fee and minimum order value cannot be negative."}), 400

    doc = {
        "_key": "singleton",
        "businessName": business_name,
        "logoUrl": clean_str(data.get("logoUrl"), 400),
        "whatsappNumber": validated_wa,
        "contactNumber": clean_str(data.get("contactNumber"), 30),
        "businessEmail": clean_str(data.get("businessEmail"), 160),
        "operatingHours": clean_str(data.get("operatingHours"), 80) or "10 PM – 6 AM",
        "deliveryAreas": clean_str(data.get("deliveryAreas"), 300),
        "deliveryFee": delivery_fee,
        "minOrderValue": min_order,
        "cashOnDeliveryEnabled": bool(data.get("cashOnDeliveryEnabled", True)),
        "upiEnabled": bool(data.get("upiEnabled", True)),
        "upiInstructions": clean_str(data.get("upiInstructions"), 400),
        "announcement": clean_str(data.get("announcement"), 300),
        "isTemporarilyClosed": bool(data.get("isTemporarilyClosed", False)),
        "closureNotice": clean_str(data.get("closureNotice"), 300),
        "updatedAt": utc_now(),
    }

    db.business_settings.update_one({"_key": "singleton"}, {"$set": doc}, upsert=True)
    saved = db.business_settings.find_one({"_key": "singleton"})

    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="settings.update",
        resource_type="business_settings",
        resource_id=saved["_id"],
        summary="Updated Midnight Monk business settings",
        metadata={
            "whatsappNumber": validated_wa,
            "deliveryFee": delivery_fee,
            "minOrderValue": min_order,
            "isTemporarilyClosed": doc["isTemporarilyClosed"],
        },
    )
    serialized = serialize_doc(saved, exclude={"_key"})
    serialized["whatsappValid"] = True
    return jsonify({"settings": serialized})
