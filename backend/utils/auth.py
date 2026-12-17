from datetime import timedelta
from functools import wraps
import bcrypt
import jwt
from bson import ObjectId
from flask import g, jsonify, request
from config import Config
from db import get_db, serialize_doc, utc_now

ROLE_MASTER = "master_admin"
ROLE_KITCHEN = "kitchen_admin"
ROLE_DELIVERY = "delivery_partner"
ALL_ROLES = {ROLE_MASTER, ROLE_KITCHEN, ROLE_DELIVERY}


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(plain_password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"), password_hash.encode("utf-8")
        )
    except Exception:
        return False


def create_access_token(user_doc: dict) -> str:
    now = utc_now()
    exp = now + timedelta(hours=Config.JWT_EXPIRY_HOURS)
    payload = {
        "sub": str(user_doc["_id"]),
        "email": user_doc["email"],
        "role": user_doc["role"],
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    return jwt.encode(payload, Config.JWT_SECRET, algorithm="HS256")


def decode_access_token(token: str):
    return jwt.decode(token, Config.JWT_SECRET, algorithms=["HS256"])


def get_token_from_request():
    cookie_token = request.cookies.get(Config.COOKIE_NAME)
    if cookie_token:
        return cookie_token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        return auth_header[7:].strip()
    return None


def require_auth(roles=None):
    allowed_roles = set(roles) if roles else None

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            token = get_token_from_request()
            if not token:
                return jsonify({"error": "Authentication required."}), 401

            try:
                claims = decode_access_token(token)
            except jwt.ExpiredSignatureError:
                return jsonify({"error": "Session expired. Please sign in again."}), 401
            except jwt.InvalidTokenError:
                return jsonify({"error": "Invalid authentication token."}), 401

            user_id = claims.get("sub")
            if not user_id or not ObjectId.is_valid(user_id):
                return jsonify({"error": "Invalid user session."}), 401

            db = get_db()
            user_doc = db.admin_users.find_one({"_id": ObjectId(user_id)})
            if not user_doc or not user_doc.get("isActive", False):
                return jsonify({"error": "Account is disabled or unavailable."}), 401

            if allowed_roles and user_doc.get("role") not in allowed_roles:
                return jsonify({"error": "You do not have permission for this action."}), 403

            g.current_user_doc = user_doc
            g.current_user = serialize_doc(user_doc, exclude={"passwordHash"})
            return fn(*args, **kwargs)

        return wrapper

    return decorator
