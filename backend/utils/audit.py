from flask import request
from db import utc_now


def log_audit(
    db,
    *,
    actor_user_doc=None,
    actor_email=None,
    action: str,
    resource_type: str,
    resource_id=None,
    summary: str = "",
    metadata=None,
):
    ip_addr = request.headers.get("X-Forwarded-For", request.remote_addr or "")
    if "," in ip_addr:
        ip_addr = ip_addr.split(",")[0].strip()

    doc = {
        "actorUserId": actor_user_doc["_id"] if actor_user_doc else None,
        "actorName": actor_user_doc.get("name", "") if actor_user_doc else "",
        "actorEmail": (
            actor_user_doc.get("email", "") if actor_user_doc else (actor_email or "")
        ),
        "actorRole": actor_user_doc.get("role", "") if actor_user_doc else "anonymous",
        "action": action,
        "resourceType": resource_type,
        "resourceId": str(resource_id) if resource_id is not None else None,
        "summary": summary,
        "metadata": metadata or {},
        "ipAddress": ip_addr,
        "timestamp": utc_now(),
    }
    db.audit_logs.insert_one(doc)
