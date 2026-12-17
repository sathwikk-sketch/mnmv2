from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from werkzeug.utils import safe_join
from config import Config
from db import ensure_indexes, get_db
from routes.audit import audit_bp
from routes.auth import auth_bp
from routes.categories import categories_bp
from routes.dashboard import dashboard_bp
from routes.delivery import delivery_bp
from routes.kitchens import kitchens_bp
from routes.menu import menu_bp
from routes.orders import orders_bp
from routes.public import public_bp
from routes.settings import settings_bp
from routes.uploads import uploads_bp
from routes.users import users_bp


def create_app():
    Config.validate()

    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = Config.MAX_CONTENT_LENGTH

    CORS(
        app,
        resources={r"/api/*": {"origins": Config.CORS_ORIGINS}},
        supports_credentials=True,
    )

    db = get_db()
    ensure_indexes(db)

    for bp in (
        public_bp,
        auth_bp,
        dashboard_bp,
        kitchens_bp,
        categories_bp,
        menu_bp,
        orders_bp,
        delivery_bp,
        settings_bp,
        users_bp,
        audit_bp,
        uploads_bp,
    ):
        app.register_blueprint(bp)

    @app.get("/api/health")
    def health():
        try:
            get_db().command("ping")
            return jsonify({"status": "ok", "database": Config.MONGODB_DB_NAME})
        except Exception:
            return jsonify({"status": "error", "error": "Database unavailable"}), 503

    @app.get("/api/uploads/<path:filename>")
    def serve_upload(filename):
        resolved = safe_join(str(Config.UPLOAD_DIR), filename)
        if not resolved:
            return jsonify({"error": "Invalid file path."}), 400
        return send_from_directory(Config.UPLOAD_DIR, filename)

    @app.errorhandler(404)
    def not_found(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(413)
    def payload_too_large(_err):
        return jsonify({"error": f"Uploaded file exceeds {Config.MAX_UPLOAD_MB} MB limit."}), 413

    @app.errorhandler(500)
    def server_error(_err):
        return jsonify({"error": "An unexpected server error occurred."}), 500

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(
        host="127.0.0.1",
        port=Config.PORT,
        debug=(Config.FLASK_ENV == "development"),
    )
