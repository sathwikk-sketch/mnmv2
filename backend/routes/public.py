import secrets
from flask import Blueprint, jsonify, make_response, request
from pymongo import ASCENDING
from db import get_db, serialize_doc, serialize_list, utc_now
from utils.validators import (
    clean_str,
    parse_object_id,
    validate_indian_mobile,
    validate_indian_whatsapp_number,
)

public_bp = Blueprint("public", __name__, url_prefix="/api/public")

ORDER_REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def _generate_unique_order_ref(db):
    for _ in range(10):
        code = "".join(secrets.choice(ORDER_REF_ALPHABET) for _ in range(6))
        ref = f"MM-{code}"
        if not db.orders.find_one({"orderRef": ref}, {"_id": 1}):
            return ref
    return f"MM-{secrets.token_hex(4).upper()}"


def _effective_price(item):
    selling = float(item.get("sellingPrice", 0))
    discounted = item.get("discountedPrice")
    if discounted is not None and 0 < float(discounted) < selling:
        return round(float(discounted), 2)
    return round(selling, 2)


def _get_public_settings(db):
    doc = db.business_settings.find_one({"_key": "singleton"})
    if not doc:
        return {
            "businessName": "Midnight Monk",
            "logoUrl": "",
            "whatsappNumber": "",
            "whatsappValid": False,
            "contactNumber": "",
            "businessEmail": "",
            "operatingHours": "10 PM – 6 AM",
            "deliveryAreas": "Selected Neighbourhood Zones",
            "deliveryFee": 0,
            "minOrderValue": 0,
            "cashOnDeliveryEnabled": True,
            "upiEnabled": True,
            "upiInstructions": "UPI payment instructions are shared directly on WhatsApp after availability confirmation.",
            "announcement": "",
            "isTemporarilyClosed": False,
            "closureNotice": "",
        }
    serialized = serialize_doc(doc, exclude={"_key"})
    serialized["whatsappValid"] = bool(
        validate_indian_whatsapp_number(serialized.get("whatsappNumber"))
    )
    return serialized


@public_bp.get("/bootstrap")
def bootstrap():
    db = get_db()
    settings = _get_public_settings(db)

    # Only kitchens that are active, open, and not paused are available for ordering
    all_active_kitchens = list(
        db.kitchens.find({"isActive": True}).sort("name", ASCENDING)
    )
    open_kitchens = [
        k for k in all_active_kitchens if k.get("isOpen", True) and not k.get("isPaused", False)
    ]
    open_kitchen_map = {str(k["_id"]): k for k in open_kitchens}

    enabled_categories = list(
        db.categories.find({"isEnabled": True}).sort("displayOrder", ASCENDING)
    )
    enabled_cat_map = {str(c["_id"]): c for c in enabled_categories}

    raw_items = list(
        db.menu_items.find({}).sort([("displayOrder", ASCENDING), ("name", ASCENDING)])
    )

    visible_items = []
    for item in raw_items:
        kitchen_id_str = str(item.get("kitchenId"))
        category_id_str = str(item.get("categoryId"))
        kitchen = open_kitchen_map.get(kitchen_id_str)
        category = enabled_cat_map.get(category_id_str)
        if not kitchen or not category:
            continue

        stock = item.get("stockCount")
        in_stock = stock is None or int(stock) > 0
        is_orderable = bool(item.get("available", True)) and in_stock
        serialized = serialize_doc(item)
        serialized["kitchenName"] = kitchen["name"]
        serialized["categoryName"] = category["name"]
        serialized["effectivePrice"] = _effective_price(item)
        serialized["available"] = is_orderable
        visible_items.append(serialized)

    response = make_response(
        jsonify(
            {
                "settings": settings,
                "kitchens": serialize_list(open_kitchens),
                "categories": serialize_list(enabled_categories),
                "menuItems": visible_items,
            }
        )
    )
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    return response


@public_bp.post("/orders/whatsapp-intent")
def create_whatsapp_order_intent():
    db = get_db()
    settings = _get_public_settings(db)

    if settings.get("isTemporarilyClosed"):
        msg = settings.get("closureNotice") or "Midnight Monk is temporarily closed for orders right now."
        return jsonify({"error": msg}), 400

    valid_wa = validate_indian_whatsapp_number(settings.get("whatsappNumber"))
    if not valid_wa:
        return (
            jsonify(
                {
                    "error": (
                        "Ordering via WhatsApp is currently unavailable because the business WhatsApp "
                        "number is not configured or failed Indian mobile validation."
                    )
                }
            ),
            400,
        )

    data = request.get_json(silent=True) or {}
    full_name = clean_str(data.get("fullName"), 120)
    mobile = validate_indian_mobile(data.get("mobile"))
    address = clean_str(data.get("address"), 300)
    area = clean_str(data.get("area"), 120)
    landmark = clean_str(data.get("landmark"), 120)
    payment_method = clean_str(data.get("paymentMethod"), 120)
    instructions = clean_str(data.get("instructions"), 300)
    raw_items = data.get("items")

    if len(full_name) < 2:
        return jsonify({"error": "Please enter your full name."}), 400
    if not mobile:
        return jsonify({"error": "Enter a valid 10-digit Indian mobile number."}), 400
    if len(address) < 6:
        return jsonify({"error": "Please enter your complete delivery address."}), 400
    if not area:
        return jsonify({"error": "Please enter your area or locality."}), 400
    if not landmark:
        return jsonify({"error": "Please enter a nearby landmark."}), 400
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return jsonify({"error": "Your cart is empty."}), 400

    is_cod = "cash" in payment_method.lower() or "cod" in payment_method.lower()
    if is_cod and not settings.get("cashOnDeliveryEnabled", True):
        return jsonify({"error": "Cash on Delivery is currently disabled."}), 400
    if not is_cod and not settings.get("upiEnabled", True):
        return jsonify({"error": "UPI payment option is currently disabled."}), 400
    if not payment_method:
        payment_method = "UPI — payment instructions confirmed through WhatsApp"

    validated_lines = []
    kitchen_ids = set()
    subtotal = 0.0

    for entry in raw_items:
        item_oid = parse_object_id(str(entry.get("id", "")))
        try:
            qty = int(entry.get("quantity", 0))
        except (TypeError, ValueError):
            qty = 0

        if not item_oid or qty < 1 or qty > 50:
            return jsonify({"error": "Invalid item or quantity in cart."}), 400

        item_doc = db.menu_items.find_one({"_id": item_oid})
        if not item_doc:
            return jsonify({"error": "One or more items in your cart are no longer on the menu."}), 400

        kitchen_doc = db.kitchens.find_one({"_id": item_doc["kitchenId"]})
        if (
            not kitchen_doc
            or not kitchen_doc.get("isActive", True)
            or not kitchen_doc.get("isOpen", True)
            or kitchen_doc.get("isPaused", False)
        ):
            return (
                jsonify(
                    {
                        "error": f"'{item_doc['name']}' belongs to a kitchen that is currently closed or unavailable."
                    }
                ),
                400,
            )

        category_doc = db.categories.find_one({"_id": item_doc["categoryId"]})
        if not category_doc or not category_doc.get("isEnabled", True):
            return (
                jsonify(
                    {
                        "error": f"'{item_doc['name']}' is in a category that is currently disabled."
                    }
                ),
                400,
            )

        stock = item_doc.get("stockCount")
        if not item_doc.get("available", True) or (stock is not None and int(stock) < qty):
            return (
                jsonify(
                    {
                        "error": f"'{item_doc['name']}' is currently sold out or has insufficient stock."
                    }
                ),
                400,
            )

        # Authoritative price calculation from MongoDB (never trust browser prices)
        unit_price = _effective_price(item_doc)
        line_total = round(unit_price * qty, 2)
        subtotal = round(subtotal + line_total, 2)
        kitchen_ids.add(kitchen_doc["_id"])

        validated_lines.append(
            {
                "menuItemId": item_doc["_id"],
                "kitchenId": kitchen_doc["_id"],
                "kitchenNameSnapshot": kitchen_doc["name"],
                "itemNameSnapshot": item_doc["name"],
                "unitPriceSnapshot": unit_price,
                "quantity": qty,
                "lineTotal": line_total,
            }
        )

    min_order = float(settings.get("minOrderValue", 0) or 0)
    if min_order > 0 and subtotal < min_order:
        return (
            jsonify(
                {
                    "error": f"Minimum order value is INR {int(min_order) if min_order.is_integer() else min_order}."
                }
            ),
            400,
        )

    delivery_fee = round(float(settings.get("deliveryFee", 0) or 0), 2)
    total = round(subtotal + delivery_fee, 2)
    order_ref = _generate_unique_order_ref(db)
    now = utc_now()

    order_doc = {
        "orderRef": order_ref,
        "source": "whatsapp_enquiry",
        "kitchenIds": list(kitchen_ids),
        "customerName": full_name,
        "customerMobile": mobile,
        "deliveryAddress": address,
        "area": area,
        "landmark": landmark,
        "instructions": instructions,
        "paymentMethod": payment_method,
        "subtotal": subtotal,
        "deliveryFee": delivery_fee,
        "total": total,
        "status": "Pending",
        "cancelReason": "",
        "internalNotes": "Customer generated WhatsApp order link (awaiting WhatsApp send & team confirmation).",
        "deliveryPartnerId": None,
        "deliveryStatus": "Unassigned",
        "createdAt": now,
        "updatedAt": now,
    }
    res = db.orders.insert_one(order_doc)
    order_id = res.inserted_id

    for line in validated_lines:
        line["orderId"] = order_id
    db.order_items.insert_many(validated_lines)

    db.order_status_history.insert_one(
        {
            "orderId": order_id,
            "fromStatus": None,
            "toStatus": "Pending",
            "note": "WhatsApp order enquiry generated from public checkout (not yet confirmed).",
            "changedByUserId": None,
            "changedByName": full_name,
            "changedByRole": "customer_whatsapp_enquiry",
            "timestamp": now,
        }
    )

    return (
        jsonify(
            {
                "orderRef": order_ref,
                "orderId": str(order_id),
                "subtotal": subtotal,
                "deliveryFee": delivery_fee,
                "total": total,
                "whatsappNumber": valid_wa,
                "items": [
                    {
                        "id": str(l["menuItemId"]),
                        "name": l["itemNameSnapshot"],
                        "kitchenName": l["kitchenNameSnapshot"],
                        "price": l["unitPriceSnapshot"],
                        "quantity": l["quantity"],
                        "lineTotal": l["lineTotal"],
                    }
                    for l in validated_lines
                ],
            }
        ),
        201,
    )
