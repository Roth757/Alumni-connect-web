from io import BytesIO
from uuid import uuid4

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image, ImageOps, UnidentifiedImageError


ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}


class ImageValidationError(ValueError):
    pass


def _load_image(upload):
    try:
        image_bytes = upload.read()
        image = Image.open(BytesIO(image_bytes))
        image.verify()
        image = Image.open(BytesIO(image_bytes))
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ImageValidationError("Unsupported or corrupted image.") from exc
    if image.format not in ALLOWED_FORMATS:
        raise ImageValidationError("Unsupported file type.")
    return image


def _process_image(image, size):
    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")
    image = ImageOps.fit(image, size, method=Image.Resampling.LANCZOS, centering=(0.5, 0.5))
    output = BytesIO()
    image.save(output, format="JPEG", quality=85, optimize=True)
    output.seek(0)
    return output


def save_profile_image(upload, profile_id, variant, size):
    if upload.size > settings.PROFILE_PHOTO_MAX_BYTES:
        raise ImageValidationError("File exceeds upload limit.")

    content_type = upload.content_type or ""
    if content_type not in ALLOWED_MIME_TYPES:
        raise ImageValidationError("Unsupported file type.")

    image = _load_image(upload)
    processed = _process_image(image, size)

    filename = f"profile-media/{profile_id}/{variant}-{uuid4().hex}.jpg"
    path = default_storage.save(filename, ContentFile(processed.read()))
    return path


def build_media_url(request, path):
    url = default_storage.url(path)
    if url.startswith("http://") or url.startswith("https://"):
        return url
    return request.build_absolute_uri(url)
