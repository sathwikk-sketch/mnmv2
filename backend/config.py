import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    PORT = int(os.getenv("PORT", "5001"))

    MONGODB_URI = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017/midnight_monk_v2")
    MONGODB_DB_NAME = os.getenv("MONGODB_DB_NAME", "midnight_monk_v2")

    JWT_SECRET = os.getenv("JWT_SECRET", "")
    JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "12"))
    COOKIE_NAME = "mm_admin_token"
    COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
        ).split(",")
        if origin.strip()
    ]

    MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "3"))
    MAX_CONTENT_LENGTH = MAX_UPLOAD_MB * 1024 * 1024
    UPLOAD_DIR = BASE_DIR / "uploads"

    @classmethod
    def validate(cls):
        if not cls.JWT_SECRET or cls.JWT_SECRET == "replace-with-strong-64-char-random-secret":
            raise RuntimeError(
                "JWT_SECRET is missing or still set to the example placeholder. "
                "Set a strong random JWT_SECRET in backend/.env before starting the server."
            )
        if cls.MONGODB_DB_NAME == "midnight_monk":
            raise RuntimeError(
                "Refusing to connect to legacy database 'midnight_monk'. "
                "Use a dedicated database such as 'midnight_monk_v2'."
            )
