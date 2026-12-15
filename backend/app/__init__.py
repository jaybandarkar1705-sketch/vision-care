from __future__ import annotations

import importlib.util
from dataclasses import asdict
from typing import Any
from urllib.parse import urlsplit

from dotenv import load_dotenv
from flask import Flask, Response, request
from flask_cors import CORS
from flask_limiter import Limiter
from limits.errors import ConfigurationError
from pymongo.database import Database
from werkzeug.middleware.proxy_fix import ProxyFix

from .config import (
    ALLOWED_REDIS_RATELIMIT_SCHEMES,
    BaseConfig,
    TestConfig,
    validate_ratelimit_storage_uri,
    validate_runtime_config,
)
from .extensions import get_client_ip, init_db_client
from .middleware import enforce_csrf_header_if_cookie
from .models import ensure_indexes
from .routes import ALL_BLUEPRINTS
from .utils import register_error_handlers, success_response


def _attach_auth_rate_limits(app: Flask, config: BaseConfig) -> Limiter:
    """Attach isolated per-app Flask-Limiter controls strictly to public auth endpoints."""
    is_production = (config.FLASK_ENV or "").strip().lower() == "production" and not config.TESTING
    storage_uri = (config.RATELIMIT_STORAGE_URI or "memory://").strip()
    storage_options: dict[str, Any] = {}

    if config.RATELIMIT_ENABLED:
        validate_ratelimit_storage_uri(storage_uri, is_production=is_production)
        scheme = (urlsplit(storage_uri).scheme or "").lower()
        if scheme in ALLOWED_REDIS_RATELIMIT_SCHEMES:
            if importlib.util.find_spec("redis") is None and scheme.startswith("redis"):
                raise RuntimeError(
                    "RATELIMIT_STORAGE_URI is configured for Redis, but the 'redis' package is missing. "
                    "Install backend/requirements.txt instead of falling back to memory://."
                )
            if scheme in {"redis", "rediss", "valkey", "valkeys"}:
                storage_options = {
                    "socket_connect_timeout": config.RATELIMIT_REDIS_SOCKET_TIMEOUT,
                    "socket_timeout": config.RATELIMIT_REDIS_SOCKET_TIMEOUT,
                }

    limiter = Limiter(
        key_func=get_client_ip,
        default_limits=[],
        storage_uri=storage_uri,
        storage_options=storage_options,
        headers_enabled=config.RATELIMIT_HEADERS_ENABLED,
        swallow_errors=False if is_production else config.RATELIMIT_SWALLOW_ERRORS,
        in_memory_fallback_enabled=False,
        enabled=config.RATELIMIT_ENABLED,
    )
    try:
        limiter.init_app(app)
    except ConfigurationError as exc:
        raise RuntimeError(
            f"Rate-limit storage initialization failed for RATELIMIT_STORAGE_URI: {exc}"
        ) from exc

    route_limits = {
        "auth.login": config.AUTH_LOGIN_LIMIT,
        "auth.google_login": config.AUTH_LOGIN_LIMIT,
        "auth.register": config.AUTH_REGISTER_LIMIT,
        "auth.forgot_password": config.AUTH_FORGOT_PASSWORD_LIMIT,
        "auth.reset_password": config.AUTH_RESET_PASSWORD_LIMIT,
        "auth.refresh": config.AUTH_REFRESH_LIMIT,
    }
    for endpoint, rule in route_limits.items():
        view_fn = app.view_functions.get(endpoint)
        if view_fn is not None:
            app.view_functions[endpoint] = limiter.limit(rule)(view_fn)

    app.extensions["limiter"] = limiter
    return limiter


def create_app(
    config_override: BaseConfig | None = None,
    *,
    db_override: Database[Any] | None = None,
) -> Flask:
    """Flask application factory for Sakharkar Vision Care."""
    load_dotenv()

    config = config_override or BaseConfig()
    validate_runtime_config(config)

    app = Flask(__name__)
    app.config.update(asdict(config))

    if config.TRUST_PROXY_COUNT > 0:
        app.wsgi_app = ProxyFix(  # type: ignore[method-assign]
            app.wsgi_app,
            x_for=config.TRUST_PROXY_COUNT,
            x_proto=config.TRUST_PROXY_COUNT,
            x_host=config.TRUST_PROXY_COUNT,
        )

    client, db = init_db_client(
        config.MONGODB_URI,
        config.MONGODB_DATABASE,
        override_db=db_override,
        tls_ca_file=config.MONGODB_TLS_CA_FILE,
    )
    app.extensions["mongo_client"] = client
    app.extensions["mongo_db"] = db

    ensure_indexes(db)

    CORS(
        app,
        resources={
            r"^/api(?:/.*)?$": {
                "origins": config.CORS_ORIGINS,
                "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
                "allow_headers": [
                    "Content-Type",
                    "X-Requested-With",
                    "Idempotency-Key",
                ],
                "supports_credentials": True,
                "vary_header": True,
            }
        },
        supports_credentials=True,
        allow_headers=[
            "Content-Type",
            "X-Requested-With",
            "Idempotency-Key",
        ],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        vary_header=True,
    )

    register_error_handlers(app)
    app.before_request(enforce_csrf_header_if_cookie)

    @app.after_request
    def apply_security_headers(response: Response) -> Response:
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        if request.path.startswith("/api/auth/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    for blueprint in ALL_BLUEPRINTS:
        app.register_blueprint(blueprint)

    _attach_auth_rate_limits(app, config)

    @app.get("/api/health")
    def health_check():
        db_status = "mock-test" if isinstance(config, TestConfig) and db_override is not None else "unknown"
        if db_override is None:
            db.command("ping")
            db_status = "connected"
        return success_response(
            {
                "service": "sakharkar-vision-care-api",
                "database": db_status,
                "environment": config.FLASK_ENV,
            }
        )

    return app
