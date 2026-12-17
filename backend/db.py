from datetime import datetime, timezone
from bson import ObjectId
from pymongo import ASCENDING, DESCENDING, MongoClient

_client = None
_db = None


def get_db(uri=None, db_name=None):
    global _client, _db
    if _db is None:
        from config import Config

        target_uri = uri or Config.MONGODB_URI
        target_db = db_name or Config.MONGODB_DB_NAME
        _client = MongoClient(target_uri, serverSelectionTimeoutMS=5000)
        _db = _client[target_db]
    return _db


def utc_now():
    return datetime.now(timezone.utc)


def ensure_indexes(db):
    # AdminUsers
    db.admin_users.create_index([("email", ASCENDING)], unique=True)
    db.admin_users.create_index([("role", ASCENDING)])
    db.admin_users.create_index([("assignedKitchenId", ASCENDING)])

    # Kitchens
    db.kitchens.create_index([("isActive", ASCENDING), ("isOpen", ASCENDING)])
    db.kitchens.create_index([("name", ASCENDING)])

    # Categories
    db.categories.create_index([("name", ASCENDING)], unique=True)
    db.categories.create_index([("displayOrder", ASCENDING), ("isEnabled", ASCENDING)])

    # MenuItems
    db.menu_items.create_index([("kitchenId", ASCENDING), ("categoryId", ASCENDING)])
    db.menu_items.create_index([("available", ASCENDING), ("displayOrder", ASCENDING)])

    # Orders
    db.orders.create_index([("orderRef", ASCENDING)], unique=True)
    db.orders.create_index([("status", ASCENDING), ("createdAt", DESCENDING)])
    db.orders.create_index([("source", ASCENDING), ("createdAt", DESCENDING)])
    db.orders.create_index([("customerMobile", ASCENDING)])
    db.orders.create_index([("kitchenIds", ASCENDING)])
    db.orders.create_index([("deliveryPartnerId", ASCENDING)])
    db.orders.create_index([("createdAt", DESCENDING)])

    # OrderItems
    db.order_items.create_index([("orderId", ASCENDING)])
    db.order_items.create_index([("kitchenId", ASCENDING)])

    # DeliveryPartners
    db.delivery_partners.create_index([("isActive", ASCENDING)])
    db.delivery_partners.create_index([("linkedUserId", ASCENDING)])

    # OrderStatusHistory
    db.order_status_history.create_index([("orderId", ASCENDING), ("timestamp", ASCENDING)])

    # AuditLogs
    db.audit_logs.create_index([("timestamp", DESCENDING)])
    db.audit_logs.create_index([("actorUserId", ASCENDING)])
    db.audit_logs.create_index([("action", ASCENDING), ("resourceType", ASCENDING)])


def serialize_value(val):
    if isinstance(val, ObjectId):
        return str(val)
    if isinstance(val, datetime):
        if val.tzinfo is None:
            val = val.replace(tzinfo=timezone.utc)
        return val.isoformat()
    if isinstance(val, list):
        return [serialize_value(item) for item in val]
    if isinstance(val, dict):
        return {k: serialize_value(v) for k, v in val.items()}
    return val


def serialize_doc(doc, exclude=None):
    if doc is None:
        return None
    exclude_set = set(exclude or ())
    out = {}
    for key, value in doc.items():
        if key in exclude_set:
            continue
        target_key = "id" if key == "_id" else key
        out[target_key] = serialize_value(value)
    return out


def serialize_list(docs, exclude=None):
    return [serialize_doc(doc, exclude=exclude) for doc in docs]
