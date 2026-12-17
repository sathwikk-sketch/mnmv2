import uuid
from flask import Blueprint, g, jsonify, request
from PIL import Image, UnidentifiedImageError
from config import Config
from db import get_db
from utils.audit import log_audit
from utils.auth import ROLE_KITCHEN, ROLE_MASTER, require_auth

uploads_bp = Blueprint("admin_uploads", __name__, url_prefix="/api/admin/uploads")

ALLOWED_FORMATS = {
    "JPEG": ".jpg",
    "PNG": ".png",
    "WEBP": ".webp",
}


@uploads_bp.post("")
@require_auth([ROLE_MASTER, ROLE_KITCHEN])
def upload_image():
    if "file" not in request.files:
        return jsonify({"error": "No image file provided."}), 400

    file = request.files["file"]
    if not file or not file.filename:
        return jsonify({"error": "Empty filename."}), 400

    try:
        file.stream.seek(0)
        with Image.open(file.stream) as img:
            img.verify()
            img_format = img.format
    except (UnidentifiedImageError, OSError, ValueError):
        return jsonify({"error": "Invalid or corrupted image file. Upload PNG, JPG, or WEBP."}), 400

    if img_format not in ALLOWED_FORMATS:
        return jsonify({"error": "Only PNG, JPG, and WEBP images are permitted."}), 400

    ext = ALLOWED_FORMATS[img_format]
    filename = f"{uuid.uuid4().hex}{ext}"
    Config.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    target_path = Config.UPLOAD_DIR / filename

    file.stream.seek(0)
    with Image.open(file.stream) as img:
        if img.mode in ("RGBA", "P") and img_format == "JPEG":
            img = img.convert("RGB")
        img.thumbnail((1400, 1400))
        img.save(target_path, format=img_format, quality=84)

    image_url = f"/api/uploads/{filename}"
    db = get_db()
    log_audit(
        db,
        actor_user_doc=g.current_user_doc,
        action="media.upload",
        resource_type="upload",
        resource_id=filename,
        summary=f"Uploaded image {filename}",
    )
    return jsonify({"url": image_url}), 201
