from pathlib import Path
import os
from datetime import timedelta
import logging
from django.core.exceptions import ImproperlyConfigured

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover - optional in constrained dev/test envs
    def load_dotenv(*_args, **_kwargs):
        return False

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
logger = logging.getLogger(__name__)


def env_bool(name, default="false"):
    return os.getenv(name, default).strip().lower() in {"1", "true", "yes", "on"}


SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "change-me")
DEBUG = env_bool("DJANGO_DEBUG", "true")
GOOGLE_OAUTH_CLIENT_ID = os.getenv("GOOGLE_OAUTH_CLIENT_ID", "")
GOOGLE_OAUTH_CLIENT_SECRET = os.getenv("GOOGLE_OAUTH_CLIENT_SECRET", "")
ALLOWED_HOSTS = [
    host
    for host in os.getenv("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if host
]
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
USE_X_FORWARDED_HOST = env_bool("DJANGO_USE_X_FORWARDED_HOST", "true")
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", "false")
SESSION_COOKIE_SECURE = env_bool("DJANGO_SESSION_COOKIE_SECURE", "false")
CSRF_COOKIE_SECURE = env_bool("DJANGO_CSRF_COOKIE_SECURE", "false")
CSRF_TRUSTED_ORIGINS = [
    origin
    for origin in os.getenv(
        "DJANGO_CSRF_TRUSTED_ORIGINS",
        "http://localhost:3000,https://connect.baptistnha.uk",
    ).split(",")
    if origin
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "channels",
    "rest_framework",
    "rest_framework.authtoken",
    "corsheaders",
    "users.apps.UsersConfig",
    "realtime_chat.apps.RealtimeChatConfig",
    "connections",
    "messaging",
    "news",
    "posts",
    "events",
    "jobs",
    "mentorship",
    "csr",
    "partners",
    "api",
    "admin_panel.apps.AdminPanelConfig",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

DB_ENGINE = os.getenv("DJANGO_DB_ENGINE")
if DB_ENGINE:
    DATABASES = {
        "default": {
            "ENGINE": DB_ENGINE,
            "NAME": os.getenv("DJANGO_DB_NAME", ""),
            "USER": os.getenv("DJANGO_DB_USER", ""),
            "PASSWORD": os.getenv("DJANGO_DB_PASSWORD", ""),
            "HOST": os.getenv("DJANGO_DB_HOST", ""),
            "PORT": os.getenv("DJANGO_DB_PORT", ""),
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
BENEFITS_TIME_ZONE = os.getenv("DJANGO_BENEFITS_TIME_ZONE", "Asia/Phnom_Penh")
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = Path(os.getenv("DJANGO_STATIC_ROOT", str(BASE_DIR / "static")))
MEDIA_URL = os.getenv("DJANGO_MEDIA_URL", "/media/")


def resolve_media_root() -> Path:
    default_media_root = BASE_DIR / "media"
    configured_media_root = os.getenv("DJANGO_MEDIA_ROOT")
    target = Path(configured_media_root) if configured_media_root else default_media_root

    try:
        target.mkdir(parents=True, exist_ok=True)
        if not os.access(target, os.W_OK):
            raise OSError(f"Media root is not writable: {target}")
        return target
    except OSError as error:
        if target != default_media_root:
            logger.warning(
                "Invalid DJANGO_MEDIA_ROOT=%s (%s). Falling back to %s.",
                target,
                error,
                default_media_root,
            )
            try:
                default_media_root.mkdir(parents=True, exist_ok=True)
                if not os.access(default_media_root, os.W_OK):
                    raise OSError(f"Media root is not writable: {default_media_root}")
                return default_media_root
            except OSError as fallback_error:
                raise ImproperlyConfigured(
                    f"Unable to initialize MEDIA_ROOT fallback at {default_media_root}: {fallback_error}"
                ) from fallback_error

        raise ImproperlyConfigured(
            f"Unable to initialize MEDIA_ROOT at {target}: {error}"
        ) from error


MEDIA_ROOT = resolve_media_root()
PROFILE_PHOTO_MAX_MB = int(os.getenv("PROFILE_PHOTO_MAX_MB", "5"))
PROFILE_PHOTO_MAX_BYTES = PROFILE_PHOTO_MAX_MB * 1024 * 1024
POST_MEDIA_MAX_MB = int(os.getenv("POST_MEDIA_MAX_MB", "15"))
POST_MEDIA_MAX_BYTES = POST_MEDIA_MAX_MB * 1024 * 1024
POST_MEDIA_STORAGE_BACKEND = (
    os.getenv("POST_MEDIA_STORAGE_BACKEND", "s3").strip().lower()
)
POST_MEDIA_BUCKET = os.getenv("POST_MEDIA_BUCKET", "").strip()
POST_MEDIA_REGION = os.getenv("POST_MEDIA_REGION", "").strip()
POST_MEDIA_ENDPOINT_URL = os.getenv("POST_MEDIA_ENDPOINT_URL", "").strip()
POST_MEDIA_ACCESS_KEY_ID = os.getenv("POST_MEDIA_ACCESS_KEY_ID", "").strip()
POST_MEDIA_SECRET_ACCESS_KEY = os.getenv("POST_MEDIA_SECRET_ACCESS_KEY", "").strip()
POST_MEDIA_PUBLIC_BASE_URL = os.getenv("POST_MEDIA_PUBLIC_BASE_URL", "").strip()
POST_MEDIA_KEY_PREFIX = (
    os.getenv("POST_MEDIA_KEY_PREFIX", "posts").strip().strip("/")
)
POST_MEDIA_S3_ADDRESSING_STYLE = os.getenv("POST_MEDIA_S3_ADDRESSING_STYLE", "").strip()
POST_MEDIA_USE_SIGNED_URLS = env_bool("POST_MEDIA_USE_SIGNED_URLS", "false")
POST_MEDIA_SIGNED_URL_TTL = int(os.getenv("POST_MEDIA_SIGNED_URL_TTL", "900"))
SERVE_MEDIA_FILES = env_bool("DJANGO_SERVE_MEDIA_FILES", "true")

CSR_PAYMENT_PROVIDER = os.getenv("CSR_PAYMENT_PROVIDER", "stub").strip().lower()
CSR_PAYMENT_ALLOW_SIMULATION = DEBUG and env_bool(
    "CSR_PAYMENT_ALLOW_SIMULATION", "true"
)
CSR_PAYMENT_STUB_CHECKOUT_PATH = (
    os.getenv("CSR_PAYMENT_STUB_CHECKOUT_PATH", "/csr/checkout").strip()
)
CSR_PAYMENT_STUB_SECRET = os.getenv("CSR_PAYMENT_STUB_SECRET", SECRET_KEY).strip()
CSR_PAYMENT_STUB_TOKEN_TTL_SECONDS = int(
    os.getenv("CSR_PAYMENT_STUB_TOKEN_TTL_SECONDS", "1800")
)
CSR_PAYMENT_WEBHOOK_SECRET = os.getenv("CSR_PAYMENT_WEBHOOK_SECRET", SECRET_KEY).strip()

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = [
    origin
    for origin in os.getenv(
        "DJANGO_CORS_ALLOWED_ORIGINS",
        "http://localhost:3000,https://connect.baptistnha.uk",
    ).split(",")
    if origin
]
CORS_ALLOW_CREDENTIALS = True

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.TokenAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ]
}

# Simple JWT Configuration
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(hours=1),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": False,
    "BLACKLIST_AFTER_ROTATION": False,
    "UPDATE_LAST_LOGIN": True,
    "ALGORITHM": "HS256",
    "SIGNING_KEY": SECRET_KEY,
    "VERIFYING_KEY": None,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "AUTH_HEADER_NAME": "HTTP_AUTHORIZATION",
    "USER_ID_FIELD": "id",
    "USER_ID_CLAIM": "user_id",
    "AUTH_TOKEN_CLASSES": ("rest_framework_simplejwt.tokens.AccessToken",),
    "TOKEN_TYPE_CLAIM": "token_type",
}

# Channel Layers - WebSocket support
# Use Redis in production for better performance and persistence
REDIS_HOST = os.getenv("REDIS_HOST", "127.0.0.1")
REDIS_PORT = int(os.getenv("REDIS_PORT", "6379"))
USE_REDIS = env_bool("USE_REDIS", "false")

if USE_REDIS:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": [(REDIS_HOST, REDIS_PORT)],
            },
        },
    }
else:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        }
    }

CSRF_TRUSTED_ORIGINS = [
    "https://connect.baptistnha.uk",
]
