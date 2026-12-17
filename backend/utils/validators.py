import re
from bson import ObjectId

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
INDIAN_MOBILE_RE = re.compile(r"^(?:\+?91|0)?[6-9]\d{9}$")
INDIAN_WHATSAPP_RE = re.compile(r"^91[6-9]\d{9}$")

ORDER_STATUSES = [
    "Pending",
    "Accepted",
    "Preparing",
    "Ready for Pickup",
    "Out for Delivery",
    "Delivered",
    "Cancelled",
]

DELIVERY_PARTNER_ALLOWED_STATUSES = {"Out for Delivery", "Delivered"}


def parse_object_id(value):
    if not value or not isinstance(value, str) or not ObjectId.is_valid(value):
        return None
    return ObjectId(value)


def clean_str(value, max_len=500):
    if value is None:
        return ""
    return str(value).strip()[:max_len]


def validate_email(value):
    cleaned = clean_str(value, 200).lower()
    return cleaned if EMAIL_RE.match(cleaned) else None


def validate_indian_mobile(value):
    cleaned = re.sub(r"[\s\-()]", "", clean_str(value, 24))
    return cleaned if INDIAN_MOBILE_RE.match(cleaned) else None


def validate_indian_whatsapp_number(value):
    """
    Validates an Indian WhatsApp number in international click-to-chat format:
    exactly 12 digits -> '91' followed by a 10-digit Indian mobile starting with 6-9.
    Rejects 11-digit local numbers, placeholders, and non-numeric values.
    """
    raw = clean_str(value, 30)
    if not raw or any(ch.isalpha() for ch in raw):
        return None
    digits = re.sub(r"[\s\-()+]", "", raw)
    if not digits.isdigit():
        return None
    return digits if INDIAN_WHATSAPP_RE.match(digits) else None


def parse_price(value, allow_none=False):
    if value is None or value == "":
        return None if allow_none else -1
    try:
        num = round(float(value), 2)
    except (TypeError, ValueError):
        return -1
    return num


def parse_non_negative_int(value, allow_none=False):
    if value is None or value == "":
        return None if allow_none else -1
    try:
        num = int(value)
    except (TypeError, ValueError):
        return -1
    return num if num >= 0 else -1
