import json
from urllib.parse import urlparse

from django.utils.html import strip_tags


ALLOWED_URL_SCHEMES = {"http", "https"}


def sanitize_plain_text(value):
    if value is None:
        return None
    if not isinstance(value, str):
        value = str(value)
    return strip_tags(value).strip()


def sanitize_url(value):
    if not value or not isinstance(value, str):
        return None
    parsed = urlparse(value)
    if parsed.scheme and parsed.scheme.lower() in ALLOWED_URL_SCHEMES:
        return value
    return None


def sanitize_rich_text(value):
    if isinstance(value, dict):
        cleaned = {}
        for key, item in value.items():
            if key == "attrs" and isinstance(item, dict):
                attrs = {}
                for attr_key, attr_value in item.items():
                    if attr_key in {"href", "src"}:
                        safe_url = sanitize_url(attr_value)
                        if safe_url:
                            attrs[attr_key] = safe_url
                    else:
                        attrs[attr_key] = attr_value
                cleaned[key] = attrs
            elif key == "text":
                cleaned[key] = sanitize_plain_text(item) or ""
            else:
                cleaned[key] = sanitize_rich_text(item)
        return cleaned
    if isinstance(value, list):
        return [sanitize_rich_text(item) for item in value]
    if isinstance(value, str):
        return sanitize_plain_text(value)
    return value


def extract_plain_text_from_rich_text(value):
    if value is None:
        return ""
    if isinstance(value, str):
        return sanitize_plain_text(value) or ""
    if isinstance(value, list):
        parts = [extract_plain_text_from_rich_text(item) for item in value]
        return " ".join(part for part in parts if part).strip()
    if isinstance(value, dict):
        if "text" in value:
            return sanitize_plain_text(value.get("text")) or ""
        return extract_plain_text_from_rich_text(value.get("content"))
    return ""


def json_size(value):
    try:
        return len(json.dumps(value))
    except (TypeError, ValueError):
        return None
