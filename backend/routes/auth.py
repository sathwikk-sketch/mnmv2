from flask import Blueprint, g, jsonify, make_response, request
from config import Config
from db import get_db, serialize_doc
from utils.audit import log_audit
from utils.auth import (
    create_access_token,
    require_auth,
    verify_password,
)
from utils.rate_limit import login_rate_limiter
from utils.validators import clean_str, validate_email

auth_bp = Blueprint("admin_auth", __name__, url_prefix="/api/admin/auth")


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = validate_email(data.get("email"))
    password = clean_str(data.get("password"), 200)

    ip_addr = request.headers.get("X-Forwarded-For", request.remote_addr or "unknown")
    rate_key = f"{ip_addr}:{email or 'unknown'}"
    allowed, retry_after = login_rate_limiter.check_and_record(rate_key)
    if not allowed:
        resp = jsonify(
            {
                "error": f"Too many login attempts. Please wait {retry_after} seconds and try again."
            }
        )
        resp.status_code = 429
        resp.headers["Retry-After"] = str(retry_after)
        return resp

    db = get_db()
    if not email or not password:
        log_audit(
            db,
            actor_email=email or "invalid",
            action="auth.login_failed",
            resource_type="admin_user",
            summary="Failed login attempt: missing email or password",
        )
        return jsonify({"error": "Email and password are required."}), 400

    user_doc = db.admin_users.find_one({"email": email})
    if not user_doc or not verify_password(password, user_doc.get("passwordHash", "")):
        log_audit(
            db,
            actor_email=email,
            action="auth.login_failed",
            resource_type="admin_user",
            summary=f"Failed login attempt for {email}",
        )
        return jsonify({"error": "Invalid email or password."}), 401

    if not user_doc.get("isActive", False):
        log_audit(
            db,
            actor_user_doc=user_doc,
            action="auth.login_blocked_inactive",
            resource_type="admin_user",
            resource_id=user_doc["_id"],
            summary=f"Blocked login for deactivated user {email}",
        )
        return jsonify({"error": "This account has been deactivated."}), 403

    login_rate_limiter.reset(rate_key)
    token = create_access_token(user_doc)
    user_payload = serialize_doc(user_doc, exclude={"passwordHash"})

    log_audit(
        db,
        actor_user_doc=user_doc,
        action="auth.login_success",
        resource_type="admin_user",
        resource_id=user_doc["_id"],
        summary=f"Admin signed in ({user_doc.get('role')})",
    )

    response = make_response(jsonify({"user": user_payload}))
    response.set_cookie(
        Config.COOKIE_NAME,
        token,
        httponly=True,
        secure=Config.COOKIE_SECURE,
        samesite="Lax",
        max_age=Config.JWT_EXPIRY_HOURS * 3600,
        path="/",
    )
    return response


@auth_bp.post("/logout")
def logout():
    response = make_response(jsonify({"ok": True}))
    response.delete_cookie(Config.COOKIE_NAME, path="/", samesite="Lax")
    return response


@auth_bp.get("/me")
@require_auth()
def me():
    return jsonify({"user": g.current_user})
