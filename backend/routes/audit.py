import re
from flask import Blueprint, jsonify, request
from pymongo import DESCENDING
from db import get_db, serialize_list
from utils.auth import ROLE_MASTER, require_auth
from utils.validators import clean_str

audit_bp = Blueprint("admin_audit", __name__, url_prefix="/api/admin/audit-logs")


@audit_bp.get("")
@require_auth([ROLE_MASTER])
def list_audit_logs():
    db = get_db()
    query = {}

    resource_type = clean_str(request.args.get("resourceType"), 60)
    if resource_type:
        query["resourceType"] = resource_type

    action_prefix = clean_str(request.args.get("action"), 60)
    if action_prefix:
        query["action"] = {"$regex": f"^{re.escape(action_prefix)}", "$options": "i"}

    q = clean_str(request.args.get("q"), 100)
    if q:
        safe = {"$regex": re.escape(q), "$options": "i"}
        query["$or"] = [
            {"actorEmail": safe},
            {"summary": safe},
            {"action": safe},
        ]

    try:
        page = max(1, int(request.args.get("page", 1)))
        limit = min(50, max(1, int(request.args.get("limit", 25))))
    except ValueError:
        page, limit = 1, 25

    total = db.audit_logs.count_documents(query)
    pages = max(1, (total + limit - 1) // limit)
    skip = (page - 1) * limit

    logs = list(db.audit_logs.find(query).sort("timestamp", DESCENDING).skip(skip).limit(limit))
    return jsonify(
        {
            "logs": serialize_list(logs),
            "total": total,
            "page": page,
            "pages": pages,
        }
    )
