from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote
from uuid import uuid4

from django.conf import settings

try:
    import boto3
    from botocore.config import Config as BotoConfig
    from botocore.exceptions import BotoCoreError, ClientError
except ImportError:  # pragma: no cover - surfaced as runtime configuration error
    boto3 = None
    BotoConfig = None
    BotoCoreError = Exception
    ClientError = Exception


class MediaStorageError(RuntimeError):
    pass


class MediaStorageConfigurationError(MediaStorageError):
    pass


class MediaStorageUploadError(MediaStorageError):
    pass


@dataclass(frozen=True)
class UploadedMediaReference:
    key: str
    url: str


MIME_EXTENSION_MAP = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
}


def canonical_media_key(media_key: str) -> str:
    return str(media_key or "").strip().lstrip("/")


def profile_media_prefix(profile_id: int) -> str:
    prefix = (getattr(settings, "POST_MEDIA_KEY_PREFIX", "") or "posts").strip("/")
    return f"{prefix}/{profile_id}/"


def key_belongs_to_profile(media_key: str, profile_id: int) -> bool:
    normalized = canonical_media_key(media_key)
    if not normalized or ".." in normalized or "\\" in normalized:
        return False
    return normalized.startswith(profile_media_prefix(profile_id))


def _guess_extension(content_type: str, original_filename: str) -> str:
    guessed = MIME_EXTENSION_MAP.get((content_type or "").lower())
    if guessed:
        return guessed
    suffix = Path(original_filename or "").suffix.lower().lstrip(".")
    if suffix and suffix.isalnum():
        return suffix
    return "bin"


def build_post_media_key(profile_id: int, original_filename: str, content_type: str) -> str:
    extension = _guess_extension(content_type, original_filename)
    return f"{profile_media_prefix(profile_id)}{uuid4().hex}.{extension}"


class S3PostMediaStorage:
    def __init__(self):
        if boto3 is None:
            raise MediaStorageConfigurationError(
                "boto3 is required for POST_MEDIA_STORAGE_BACKEND=s3."
            )
        self.bucket = getattr(settings, "POST_MEDIA_BUCKET", "").strip()
        if not self.bucket:
            raise MediaStorageConfigurationError("POST_MEDIA_BUCKET is not configured.")
        self.endpoint_url = getattr(settings, "POST_MEDIA_ENDPOINT_URL", "").strip()
        self.region = getattr(settings, "POST_MEDIA_REGION", "").strip()
        self.public_base_url = getattr(settings, "POST_MEDIA_PUBLIC_BASE_URL", "").strip()
        self.signed_urls = bool(getattr(settings, "POST_MEDIA_USE_SIGNED_URLS", False))
        self.signed_ttl = int(getattr(settings, "POST_MEDIA_SIGNED_URL_TTL", 900))
        self.client = self._build_client()

    def _build_client(self):
        kwargs = {}
        access_key = getattr(settings, "POST_MEDIA_ACCESS_KEY_ID", "").strip()
        secret_key = getattr(settings, "POST_MEDIA_SECRET_ACCESS_KEY", "").strip()
        addressing_style = getattr(settings, "POST_MEDIA_S3_ADDRESSING_STYLE", "").strip()

        if access_key and secret_key:
            kwargs["aws_access_key_id"] = access_key
            kwargs["aws_secret_access_key"] = secret_key
        if self.region:
            kwargs["region_name"] = self.region
        if self.endpoint_url:
            kwargs["endpoint_url"] = self.endpoint_url
        if addressing_style:
            if BotoConfig is None:
                raise MediaStorageConfigurationError(
                    "botocore is required when POST_MEDIA_S3_ADDRESSING_STYLE is set."
                )
            kwargs["config"] = BotoConfig(s3={"addressing_style": addressing_style})

        return boto3.client("s3", **kwargs)

    def upload_bytes(
        self,
        *,
        key: str,
        content: bytes,
        content_type: str,
    ) -> UploadedMediaReference:
        normalized_key = canonical_media_key(key)
        try:
            self.client.put_object(
                Bucket=self.bucket,
                Key=normalized_key,
                Body=content,
                ContentType=content_type,
            )
        except (BotoCoreError, ClientError) as exc:
            raise MediaStorageUploadError("Failed to upload media to object storage.") from exc
        return UploadedMediaReference(key=normalized_key, url=self.build_public_url(normalized_key))

    def build_public_url(self, key: str) -> str:
        normalized_key = canonical_media_key(key)
        quoted = quote(normalized_key, safe="/")
        if self.public_base_url:
            return f"{self.public_base_url.rstrip('/')}/{quoted}"
        if self.endpoint_url:
            return f"{self.endpoint_url.rstrip('/')}/{self.bucket}/{quoted}"
        if self.region and self.region != "us-east-1":
            return f"https://{self.bucket}.s3.{self.region}.amazonaws.com/{quoted}"
        return f"https://{self.bucket}.s3.amazonaws.com/{quoted}"

    def build_access_url(self, key: str) -> str:
        normalized_key = canonical_media_key(key)
        if not self.signed_urls:
            return self.build_public_url(normalized_key)
        try:
            return self.client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket, "Key": normalized_key},
                ExpiresIn=self.signed_ttl,
            )
        except (BotoCoreError, ClientError) as exc:
            raise MediaStorageUploadError("Failed to generate signed media URL.") from exc


@lru_cache(maxsize=1)
def get_post_media_storage():
    backend = (getattr(settings, "POST_MEDIA_STORAGE_BACKEND", "") or "s3").lower()
    if backend == "s3":
        return S3PostMediaStorage()
    raise MediaStorageConfigurationError(
        f"Unsupported POST_MEDIA_STORAGE_BACKEND={backend!r}. Expected 's3'."
    )
