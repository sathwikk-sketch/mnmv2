from datetime import datetime, timedelta, timezone
from bson import ObjectId
from flask import Blueprint, g, jsonify, request
from pymongo import DESCENDING
from db import get_db, serialize_doc, serialize_list, utc_now
from routes.public import _effective_price, _generate_unique_order_ref
from utils.audit import log_audit
from utils.auth import ROLE_DELIVERY, ROLE_KITCHEN, ROLE_MASTER, require_auth
from utils.validators import (
    DELIVERY_PARTNER_ALLOWED_STATUSES,
    ORDER_STATUSES,
    clean_str,
    parse_object_id,
    validate_indian_mobile,
)

orders_bp = Blueprint("admin_orders", __name__, url_prefix="/api/admin/orders")


def _can_access_order(db, user, order_doc):
    role = user.get("role")
    if role == ROLE_MASTER:
        return True
    if role == ROLE_KITCHEN:
        return user.get("assignedKitchenId") in (order_doc.get("kitchenIds") or [])
    if role == ROLE_DELIVERY:
        partner = db.delivery_partners.find_one({"linkedUserId": user["_id"]})
        if not partner:
            return False
        return order_doc.get("deliveryPartnerId") == partner["_id"]
    return False


@orders_bp.get("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY])
def list_orders():
    db = get_db()
    user = g.current_user_doc
    role = user.get("role")

    query = {}
    if role == ROLE_KITCHEN:
        query["kitchenIds"] = user.get("assignedKitchenId")
    elif role == ROLE_DELIVERY:
        partner = db.delivery_partners.find_one({"linkedUserId": user["_id"]})
        if not partner:
            return jsonify({"orders": [], "total": 0, "page": 1, "pages": 1})
        query["deliveryPartnerId"] = partner["_id"]

    status = clean_str(request.args.get("status"), 40)
    if status and status in ORDER_STATUSES:
        query["status"] = status

    source = clean_str(request.args.get("source"), 40)
    if source in ("whatsapp_enquiry", "manual_admin"):
        query["source"] = source

    if role == ROLE_MASTER and request.args.get("kitchenId"):
        k_oid = parse_object_id(request.args.get("kitchenId"))
        if k_oid:
            query["kitchenIds"] = k_oid

    date_str = clean_str(request.args.get("date"), 20)
    if date_str:
        try:
            day = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
            query["createdAt"] = {"$gte": day, "$lt": day + timedelta(days=1)}
        except ValueError:
            pass

    q = clean_str(request.args.get("q"), 100)
    if q:
        import re

        safe_regex = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [
            {"orderRef": safe_regex},
            {"customerName": safe_regex},
            {"customerMobile": safe_regex},
        ]

    try:
        page = max(1, int(request.args.get("page", 1)))
        limit = min(50, max(1, int(request.args.get("limit", 20))))
    except ValueError:
        page, limit = 1, 20

    total = db.orders.count_documents(query)
    pages = max(1, (total + limit - 1) // limit)
    skip = (page - 1) * limit

    orders = list(db.orders.find(query).sort("createdAt", DESCENDING).skip(skip).limit(limit))
    partner_map = {
        str(p["_id"]): p["name"] for p in db.delivery_partners.find({}, {"name": 1})
    }

    result = []
    for order in orders:
        s = serialize_doc(order)
        if order.get("deliveryPartnerId"):
            s["deliveryPartnerName"] = partner_map.get(str(order["deliveryPartnerId"]), "")
        else:
            s["deliveryPartnerName"] = ""
        result.append(s)

    return jsonify({"orders": result, "total": total, "page": page, "pages": pages})


@orders_bp.get("/<order_id>")
@require_auth([ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY])
def get_order_detail(order_id):
    oid = parse_object_id(order_id)
    if not oid:
        return jsonify({"error": "Invalid order ID."}), 400

    db = get_db()
    order_doc = db.orders.find_one({"_id": oid})
    if not order_doc:
        return jsonify({"error": "Order not found."}), 404

    if not _can_access_order(db, g.current_user_doc, order_doc):
        return jsonify({"error": "You do not have permission to view this order."}), 403

    items = list(db.order_items.find({"orderId": oid}))
    history = list(db.order_status_history.find({"orderId": oid}).sort("timestamp", 1))
    partner = (
        db.delivery_partners.find_one({"_id": order_doc["deliveryPartnerId"]})
        if order_doc.get("deliveryPartnerId")
        else None
    )

    return jsonify(
        {
            "order": serialize_doc(order_doc),
            "items": serialize_list(items),
            "history": serialize_list(history),
            "deliveryPartner": serialize_doc(partner),
        }
    )


@orders_bp.post("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def create_manual_order():
    db = get_db()
    user = g.current_user_doc
    data = request.get_json(silent=True) or {}

    customer_name = clean_str(data.get("customerName"), 120)
    customer_mobile = validate_indian_mobile(data.get("customerMobile"))
    address = clean_str(data.get("deliveryAddress"), 300)
    area = clean_str(data.get("area"), 120)
    landmark = clean_str(data.get("landmark"), 120)
    payment_method = clean_str(data.get("paymentMethod"), 120) or "UPI"
    instructions = clean_str(data.get("instructions"), 300)
    initial_status = clean_str(data.get("status"), 40) or "Accepted"
    if initial_status not in ORDER_STATUSES:
        initial_status = "Accepted"

    if len(customer_name) < 2 or not customer_mobile or len(address) < 4:
        return jsonify({"error": "Customer name, valid mobile, and address are required."}), 400

    raw_items = data.get("items") or []
    if not isinstance(raw_items, list) or len(raw_items) == 0:
        return jsonify({"error": "Add at least one item to record an order."}), 400

    settings_doc = db.business_settings.find_one({"_key": "singleton"}) or {}
    try:
        delivery_fee = round(
            float(data.get("deliveryFee", settings_doc.get("deliveryFee", 0)) or 0), 2
        )
    except (TypeError, ValueError):
        delivery_fee = 0.0

    validated_lines = []
    kitchen_ids = set()
    subtotal = 0.0

    for entry in raw_items:
        item_oid = parse_object_id(str(entry.get("menuItemId", "")))
        try:
            qty = int(entry.get("quantity", 0))
        except (TypeError, ValueError):
            qty = 0
        if not item_oid or qty < 1:
            return jsonify({"error": "Invalid menu item or quantity."}), 400

        item_doc = db.menu_items.find_one({"_id": item_oid})
        if not item_doc:
            return jsonify({"error": "Menu item not found."}), 404
        if user.get("role") == ROLE_KITCHEN and item_doc.get("kitchenId") != user.get("assignedKitchenId"):
            return jsonify({"error": "Kitchen Admin can only record orders for their own kitchen."}), 403

        kitchen_doc = db.kitchens.find_one({"_id": item_doc["kitchenId"]})
        unit_price = _effective_price(item_doc)
        line_total = round(unit_price * qty, 2)
        subtotal = round(subtotal + line_total, 2)
        kitchen_ids.add(item_doc["kitchenId"])

        validated_lines.append(
            {
                "menuItemId": item_doc["_id"],
                "kitchenId": item_doc["kitchenId"],
                "kitchenNameSnapshot": kitchen_doc["name"] if kitchen_doc else "Kitchen",
                "itemNameSnapshot": item_doc["name"],
                "unitPriceSnapshot": unit_price,
                "quantity": qty,
                "lineTotal": line_total,
            }
        )

    total = round(subtotal + delivery_fee, 2)
    order_ref = _generate_unique_order_ref(db)
    now = utc_now()

    order_doc = {
        "orderRef": order_ref,
        "source": "manual_admin",
        "kitchenIds": list(kitchen_ids),
        "customerName": customer_name,
        "customerMobile": customer_mobile,
        "deliveryAddress": address,
        "area": area,
        "landmark": landmark,
        "instructions": instructions,
        "paymentMethod": payment_method,
        "subtotal": subtotal,
        "deliveryFee": delivery_fee,
        "total": total,
        "status": initial_status,
        "cancelReason": "",
        "internalNotes": clean_str(data.get("internalNotes"), 400),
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
            "toStatus": initial_status,
            "note": "Order manually recorded from WhatsApp by admin.",
            "changedByUserId": user["_id"],
            "changedByName": user.get("name", ""),
            "changedByRole": user.get("role", ""),
            "timestamp": now,
        }
    )

    log_audit(
        db,
        actor_user_doc=user,
        action="order.create_manual",
        resource_type="order",
        resource_id=order_id,
        summary=f"Recorded WhatsApp order {order_ref} (INR {total})",
    )
    order_doc["_id"] = order_id
    return jsonify({"order": serialize_doc(order_doc)}), 201


@orders_bp.patch("/<order_id>/status")
@require_auth([ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY])
def update_order_status(order_id):
    oid = parse_object_id(order_id)
    if not oid:
        return jsonify({"error": "Invalid order ID."}), 400

    db = get_db()
    user = g.current_user_doc
    order_doc = db.orders.find_one({"_id": oid})
    if not order_doc:
        return jsonify({"error": "Order not found."}), 404

    if not _can_access_order(db, user, order_doc):
        return jsonify({"error": "You do not have permission to modify this order."}), 403

    data = request.get_json(silent=True) or {}
    new_status = clean_str(data.get("status"), 40)
    note = clean_str(data.get("note"), 300)
    cancel_reason = clean_str(data.get("cancelReason"), 300)

    if new_status not in ORDER_STATUSES:
        return jsonify({"error": "Invalid order status."}), 400

    if user.get("role") == ROLE_DELIVERY and new_status not in DELIVERY_PARTNER_ALLOWED_STATUSES:
        return (
            jsonify(
                {
                    "error": "Delivery partners can only update status to 'Out for Delivery' or 'Delivered'."
                }
            ),
            403,
        )

    if new_status == "Cancelled" and not cancel_reason:
        return jsonify({"error": "Please provide a cancellation reason."}), 400

    old_status = order_doc.get("status")
    now = utc_now()
    updates = {"status": new_status, "updatedAt": now}
    if new_status == "Cancelled":
        updates["cancelReason"] = cancel_reason
    if new_status in ("Out for Delivery", "Delivered"):
        updates["deliveryStatus"] = new_status

    db.orders.update_one({"_id": oid}, {"$set": updates})
    db.order_status_history.insert_one(
        {
            "orderId": oid,
            "fromStatus": old_status,
            "toStatus": new_status,
            "note": cancel_reason if new_status == "Cancelled" else note,
            "changedByUserId": user["_id"],
            "changedByName": user.get("name", ""),
            "changedByRole": user.get("role", ""),
            "timestamp": now,
        }
    )

    log_audit(
        db,
        actor_user_doc=user,
        action="order.status_update",
        resource_type="order",
        resource_id=oid,
        summary=f"Order {order_doc['orderRef']}: {old_status} -> {new_status}",
        metadata={"fromStatus": old_status, "toStatus": new_status, "reason": cancel_reason},
    )

    updated = db.orders.find_one({"_id": oid})
    return jsonify({"order": serialize_doc(updated)})


@orders_bp.patch("/<order_id>/notes")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def update_order_notes(order_id):
    oid = parse_object_id(order_id)
    if not oid:
        return jsonify({"error": "Invalid order ID."}), 400

    db = get_db()
    user = g.current_user_doc
    order_doc = db.orders.find_one({"_id": oid})
    if not order_doc:
        return jsonify({"error": "Order not found."}), 404
    if not _can_access_order(db, user, order_doc):
        return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    notes = clean_str(data.get("internalNotes"), 600)
    db.orders.update_one(
        {"_id": oid}, {"$set": {"internalNotes": notes, "updatedAt": utc_now()}}
    )
    log_audit(
        db,
        actor_user_doc=user,
        action="order.notes_update",
        resource_type="order",
        resource_id=oid,
        summary=f"Updated internal notes on {order_doc['orderRef']}",
    )
    return jsonify({"order": serialize_doc(db.orders.find_one({"_id": oid}))})


@orders_bp.patch("/<order_id>/assign-delivery")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def assign_delivery_partner(order_id):
    oid = parse_object_id(order_id)
    if not oid:
        return jsonify({"error": "Invalid order ID."}), 400

    db = get_db()
    user = g.current_user_doc
    order_doc = db.orders.find_one({"_id": oid})
    if not order_doc:
        return jsonify({"error": "Order not found."}), 404
    if not _can_access_order(db, user, order_doc):
        return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    partner_raw = data.get("deliveryPartnerId")
    if not partner_raw:
        db.orders.update_one(
            {"_id": oid},
            {
                "$set": {
                    "deliveryPartnerId": None,
                    "deliveryStatus": "Unassigned",
                    "updatedAt": utc_now(),
                }
            },
        )
        return jsonify({"order": serialize_doc(db.orders.find_one({"_id": oid}))})

    partner_oid = parse_object_id(partner_raw)
    partner = db.delivery_partners.find_one({"_id": partner_oid, "isActive": True}) if partner_oid else None
    if not partner:
        return jsonify({"error": "Active delivery partner not found."}), 400

    now = utc_now()
    db.orders.update_one(
        {"_id": oid},
        {
            "$set": {
                "deliveryPartnerId": partner["_id"],
                "deliveryStatus": "Assigned",
                "updatedAt": now,
            }
        },
    )
    db.order_status_history.insert_one(
        {
            "orderId": oid,
            "fromStatus": order_doc.get("status"),
            "toStatus": order_doc.get("status"),
            "note": f"Assigned delivery partner: {partner['name']}",
            "changedByUserId": user["_id"],
            "changedByName": user.get("name", ""),
            "changedByRole": user.get("role", ""),
            "timestamp": now,
        }
    )
    log_audit(
        db,
        actor_user_doc=user,
        action="order.assign_delivery",
        resource_type="order",
        resource_id=oid,
        summary=f"Assigned {partner['name']} to {order_doc['orderRef']}",
    )
    return jsonify({"order": serialize_doc(db.orders.find_one({"_id": oid}))})
