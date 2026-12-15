from __future__ import annotations

import os
from dataclasses import dataclass, field
from urllib.parse import urlsplit

ALLOWED_REDIS_RATELIMIT_SCHEMES = frozenset(
    {"redis", "rediss", "redis+unix", "valkey", "valkeys", "valkey+unix"}
)
ALLOWED_DEV_RATELIMIT_SCHEMES = ALLOWED_REDIS_RATELIMIT_SCHEMES | {"memory"}


def _parse_bool(raw: str | None, default: bool = False) -> bool:
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_int(raw: str | None, default: int) -> int:
    if not raw:
        return default
    try:
        value = int(raw.strip())
        return value if value > 0 else default
    except ValueError:
        return default


def _parse_nonneg_int(raw: str | None, default: int = 0) -> int:
    if not raw:
        return default
    try:
        value = int(raw.strip())
        return value if value >= 0 else default
    except ValueError:
        return default


def _parse_optional_bool(raw: str | None) -> bool | None:
    if raw is None or not raw.strip():
        return None
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _parse_float(raw: str | None, default: float) -> float:
    if not raw:
        return default
    try:
        value = float(raw.strip())
        return value if value > 0 else default
    except ValueError:
        return default


def _default_cookie_secure() -> bool | None:
    return _parse_optional_bool(os.getenv("COOKIE_SECURE"))


def _default_cookie_samesite() -> str | None:
    raw = (os.getenv("COOKIE_SAMESITE") or "").strip()
    return raw or None


DEFAULT_DEV_ORIGIN = "http://localhost:5173"


def _parse_origins(raw: str | None) -> list[str]:
    if not raw:
        return [DEFAULT_DEV_ORIGIN]
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    return origins or [DEFAULT_DEV_ORIGIN]


def normalize_cors_origins(
    origins: list[str],
    *,
    include_dev_localhost: bool = False,
) -> list[str]:
    """Normalize explicit origins, forbid wildcards with credentials, and include dev localhost."""
    cleaned: list[str] = []
    seen: set[str] = set()

    for raw in origins:
        origin = (raw or "").strip().rstrip("/")
        if not origin:
            continue
        if "*" in origin:
            raise RuntimeError(
                "Wildcard CORS origins ('*') are prohibited when supports_credentials=True is enabled."
            )
        parsed = urlsplit(origin)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc or parsed.path:
            raise RuntimeError(
                f'Invalid CORS origin "{origin}". Use an explicit scheme + host[:port] origin.'
            )
        if origin not in seen:
            seen.add(origin)
            cleaned.append(origin)

    if include_dev_localhost and DEFAULT_DEV_ORIGIN not in seen:
        seen.add(DEFAULT_DEV_ORIGIN)
        cleaned.append(DEFAULT_DEV_ORIGIN)

    if not cleaned:
        raise RuntimeError("At least one explicit non-wildcard CORS origin must be configured.")

    return cleaned


@dataclass
class BaseConfig:
    """Environment-driven Flask and MongoDB configuration."""

    FLASK_ENV: str = field(default_factory=lambda: os.getenv("FLASK_ENV", "development"))
    TESTING: bool = False
    DEBUG: bool = field(default_factory=lambda: _parse_bool(os.getenv("FLASK_DEBUG"), False))

    SECRET_KEY: str = field(default_factory=lambda: os.getenv("SECRET_KEY", ""))
    JWT_SECRET_KEY: str = field(default_factory=lambda: os.getenv("JWT_SECRET_KEY", ""))

    MONGODB_URI: str = field(default_factory=lambda: os.getenv("MONGODB_URI", ""))
    MONGODB_DATABASE: str = field(
        default_factory=lambda: os.getenv("MONGODB_DATABASE", "sakharkar_vision_care")
    )

    CORS_ORIGINS: list[str] = field(
        default_factory=lambda: _parse_origins(os.getenv("FRONTEND_ORIGIN"))
    )

    ACCESS_TOKEN_EXPIRY: int = field(
        default_factory=lambda: _parse_int(os.getenv("ACCESS_TOKEN_EXPIRY"), 900)
    )
    REFRESH_TOKEN_EXPIRY: int = field(
        default_factory=lambda: _parse_int(os.getenv("REFRESH_TOKEN_EXPIRY"), 604800)
    )
    RESET_TOKEN_EXPIRY: int = field(
        default_factory=lambda: _parse_int(os.getenv("RESET_TOKEN_EXPIRY"), 1800)
    )

    COOKIE_SECURE: bool | None = field(default_factory=_default_cookie_secure)
    COOKIE_SAMESITE: str | None = field(default_factory=_default_cookie_samesite)
    COOKIE_DOMAIN: str | None = field(
        default_factory=lambda: os.getenv("COOKIE_DOMAIN") or None
    )

    ACCESS_COOKIE_NAME: str = "svc_access_token"
    REFRESH_COOKIE_NAME: str = "svc_refresh_token"
    MAX_CONTENT_LENGTH: int = 2 * 1024 * 1024  # 2 MiB JSON safeguard

    MONGODB_TLS_CA_FILE: str | None = field(
        default_factory=lambda: (os.getenv("MONGODB_TLS_CA_FILE") or "").strip() or None
    )

    ALLOW_HTTP_IMAGE_URLS: bool | None = field(
        default_factory=lambda: _parse_optional_bool(os.getenv("ALLOW_HTTP_IMAGE_URLS"))
    )
    MAX_IMAGE_DATA_URL_BYTES: int = field(
        default_factory=lambda: _parse_int(os.getenv("MAX_IMAGE_DATA_URL_BYTES"), 524288)
    )
    MAX_PRODUCT_IMAGES: int = field(
        default_factory=lambda: _parse_int(os.getenv("MAX_PRODUCT_IMAGES"), 8)
    )

    RATELIMIT_ENABLED: bool = field(
        default_factory=lambda: _parse_bool(os.getenv("RATELIMIT_ENABLED"), True)
    )
    RATELIMIT_STORAGE_URI: str = field(
        default_factory=lambda: (os.getenv("RATELIMIT_STORAGE_URI") or "memory://").strip()
        or "memory://"
    )
    RATELIMIT_HEADERS_ENABLED: bool = field(
        default_factory=lambda: _parse_bool(os.getenv("RATELIMIT_HEADERS_ENABLED"), True)
    )
    RATELIMIT_SWALLOW_ERRORS: bool = field(
        default_factory=lambda: _parse_bool(os.getenv("RATELIMIT_SWALLOW_ERRORS"), False)
    )
    RATELIMIT_IN_MEMORY_FALLBACK: bool = False
    RATELIMIT_REDIS_SOCKET_TIMEOUT: float = field(
        default_factory=lambda: _parse_float(os.getenv("RATELIMIT_REDIS_SOCKET_TIMEOUT"), 2.0)
    )
    STOCK_RESTORATION_LEASE_SECONDS: int = field(
        default_factory=lambda: _parse_int(os.getenv("STOCK_RESTORATION_LEASE_SECONDS"), 30)
    )
    TRUST_PROXY_COUNT: int = field(
        default_factory=lambda: _parse_nonneg_int(os.getenv("TRUST_PROXY_COUNT"), 0)
    )
    AUTH_LOGIN_LIMIT: str = field(
        default_factory=lambda: (os.getenv("AUTH_LOGIN_LIMIT") or "10 per minute").strip()
    )
    AUTH_REGISTER_LIMIT: str = field(
        default_factory=lambda: (os.getenv("AUTH_REGISTER_LIMIT") or "10 per minute").strip()
    )
    AUTH_FORGOT_PASSWORD_LIMIT: str = field(
        default_factory=lambda: (os.getenv("AUTH_FORGOT_PASSWORD_LIMIT") or "5 per minute").strip()
    )
    AUTH_RESET_PASSWORD_LIMIT: str = field(
        default_factory=lambda: (os.getenv("AUTH_RESET_PASSWORD_LIMIT") or "5 per minute").strip()
    )
    AUTH_REFRESH_LIMIT: str = field(
        default_factory=lambda: (os.getenv("AUTH_REFRESH_LIMIT") or "20 per minute").strip()
    )
    GOOGLE_CLIENT_ID: str = field(default_factory=lambda: os.getenv("GOOGLE_CLIENT_ID", ""))

    def __post_init__(self) -> None:
        env_norm = (self.FLASK_ENV or "development").strip().lower()
        is_prod_runtime = env_norm == "production" and not self.TESTING
        if env_norm == "production":
            self.ALLOW_HTTP_IMAGE_URLS = False
            self.RATELIMIT_SWALLOW_ERRORS = False
            self.RATELIMIT_IN_MEMORY_FALLBACK = False
        elif self.ALLOW_HTTP_IMAGE_URLS is None:
            self.ALLOW_HTTP_IMAGE_URLS = env_norm == "development"

        self.CORS_ORIGINS = normalize_cors_origins(
            self.CORS_ORIGINS,
            include_dev_localhost=(env_norm == "development" and not self.TESTING),
        )
        has_https_cors = any(urlsplit(origin).scheme == "https" for origin in self.CORS_ORIGINS)

        if self.COOKIE_SAMESITE is None:
            self.COOKIE_SAMESITE = "None" if (is_prod_runtime and has_https_cors) else "Lax"
        else:
            samesite_norm = str(self.COOKIE_SAMESITE).strip().lower()
            samesite_map = {"lax": "Lax", "strict": "Strict", "none": "None"}
            if samesite_norm not in samesite_map:
                raise RuntimeError(
                    f'Invalid COOKIE_SAMESITE "{self.COOKIE_SAMESITE}". Expected Lax, Strict, or None.'
                )
            self.COOKIE_SAMESITE = samesite_map[samesite_norm]

        if self.COOKIE_SECURE is None:
            self.COOKIE_SECURE = bool(is_prod_runtime or self.COOKIE_SAMESITE == "None")
        else:
            self.COOKIE_SECURE = bool(self.COOKIE_SECURE)

        if (is_prod_runtime and has_https_cors) or (
            not self.TESTING and self.COOKIE_SAMESITE == "None"
        ):
            # Cross-origin HTTPS cookies and SameSite=None always require Secure=True in browsers.
            self.COOKIE_SECURE = True


@dataclass
class TestConfig(BaseConfig):
    """Isolated test configuration backed by a separate test database."""

    FLASK_ENV: str = "testing"
    TESTING: bool = True
    DEBUG: bool = False
    SECRET_KEY: str = "test-suite-ephemeral-flask-key-only-for-pytest"
    JWT_SECRET_KEY: str = "test-suite-ephemeral-jwt-key-only-for-pytest"
    CORS_ORIGINS: list[str] = field(
        default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"]
    )
    MONGODB_DATABASE: str = field(
        default_factory=lambda: os.getenv(
            "TEST_MONGODB_DATABASE", "sakharkar_vision_care_test"
        )
    )
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "Lax"
    ALLOW_HTTP_IMAGE_URLS: bool | None = False
    RATELIMIT_ENABLED: bool = True
    RATELIMIT_STORAGE_URI: str = "memory://"
    TRUST_PROXY_COUNT: int = 0


def validate_ratelimit_storage_uri(raw_uri: str, *, is_production: bool) -> None:
    """Validate rate-limit storage URI schemes and prevent unsafe in-memory fallback in production."""
    cleaned = (raw_uri or "").strip()
    if not cleaned:
        raise RuntimeError(
            "RATELIMIT_STORAGE_URI must not be empty when rate limiting is enabled."
        )

    try:
        parsed = urlsplit(cleaned)
        _ = parsed.port
    except ValueError as exc:
        raise RuntimeError(f"Invalid RATELIMIT_STORAGE_URI configuration: {exc}") from exc

    scheme = (parsed.scheme or "").lower()
    if is_production:
        if scheme == "memory" or scheme not in ALLOWED_REDIS_RATELIMIT_SCHEMES:
            allowed = ", ".join(f"{s}://" for s in sorted(ALLOWED_REDIS_RATELIMIT_SCHEMES))
            raise RuntimeError(
                "Production requires a distributed Redis/Valkey RATELIMIT_STORAGE_URI "
                f"({allowed}); memory:// and unrecognized schemes are rejected."
            )
    elif scheme not in ALLOWED_DEV_RATELIMIT_SCHEMES:
        raise RuntimeError(
            f'Unsupported RATELIMIT_STORAGE_URI scheme "{scheme or "missing"}". '
            "Use memory:// in development/test or redis:// / rediss:// in production."
        )

    if scheme in {"redis", "rediss", "valkey", "valkeys"} and not parsed.hostname:
        raise RuntimeError(
            f'RATELIMIT_STORAGE_URI with scheme "{scheme}://" must include a valid hostname.'
        )
    if scheme in {"redis+unix", "valkey+unix"} and not (parsed.path or "").strip():
        raise RuntimeError(
            f'RATELIMIT_STORAGE_URI with scheme "{scheme}://" must include a socket path.'
        )


def validate_runtime_config(config: BaseConfig) -> None:
    """Validate mandatory security keys, CORS origins, and rate-limit storage."""
    env_norm = (config.FLASK_ENV or "development").strip().lower()
    config.CORS_ORIGINS = normalize_cors_origins(
        config.CORS_ORIGINS,
        include_dev_localhost=(env_norm == "development" and not config.TESTING),
    )

    if config.TESTING:
        return

    missing: list[str] = []
    if not config.SECRET_KEY or config.SECRET_KEY.startswith("replace-with"):
        missing.append("SECRET_KEY")
    if not config.JWT_SECRET_KEY or config.JWT_SECRET_KEY.startswith("replace-with"):
        missing.append("JWT_SECRET_KEY")
    if not config.MONGODB_URI or "<username>" in config.MONGODB_URI:
        missing.append("MONGODB_URI")

    if missing:
        joined = ", ".join(missing)
        raise RuntimeError(
            f"Missing or placeholder environment configuration for: {joined}. "
            "Configure backend/.env from backend/.env.example before starting the server."
        )

    is_production = config.FLASK_ENV.strip().lower() == "production"
    if config.RATELIMIT_ENABLED:
        validate_ratelimit_storage_uri(
            config.RATELIMIT_STORAGE_URI,
            is_production=is_production,
        )
        if is_production and (config.RATELIMIT_IN_MEMORY_FALLBACK or config.RATELIMIT_SWALLOW_ERRORS):
            raise RuntimeError(
                "Production prohibits silent in-memory fallback or swallowing Redis rate-limit errors."
            )
