from __future__ import annotations

from pathlib import Path
from typing import Any

import certifi
from argon2 import PasswordHasher
from flask import current_app, request
from pymongo import MongoClient
from pymongo.database import Database

password_hasher = PasswordHasher(
    time_cost=2,
    memory_cost=65536,
    parallelism=2,
    hash_len=32,
    salt_len=16,
)


def get_client_ip() -> str:
    """
    Resolve client peer IP strictly from WSGI `remote_addr`.
    Reverse-proxy headers are only applied when Werkzeug ProxyFix is configured via `TRUST_PROXY_COUNT`.
    """
    return request.remote_addr or "127.0.0.1"


def resolve_tls_ca_file(uri: str, configured_ca_file: str | None = None) -> str | None:
    """Return a verified CA certificate bundle path for TLS MongoDB connections."""
    if configured_ca_file:
        candidate = Path(configured_ca_file)
        if not candidate.is_file():
            raise RuntimeError("Configured MONGODB_TLS_CA_FILE path does not exist.")
        return str(candidate)

    uri_lower = (uri or "").strip().lower()
    if uri_lower.startswith("mongodb+srv://") or "tls=true" in uri_lower or "ssl=true" in uri_lower:
        return certifi.where()
    return None


def init_db_client(
    uri: str,
    database_name: str,
    override_db: Database[Any] | None = None,
    *,
    tls_ca_file: str | None = None,
) -> tuple[MongoClient[Any] | None, Database[Any]]:
    """Initialize a PyMongo client and database reference or attach an explicit test DB."""
    if override_db is not None:
        return None, override_db

    client_kwargs: dict[str, Any] = {
        "serverSelectionTimeoutMS": 5000,
        "connectTimeoutMS": 5000,
    }
    resolved_ca = resolve_tls_ca_file(uri, tls_ca_file)
    if resolved_ca:
        client_kwargs["tlsCAFile"] = resolved_ca

    client: MongoClient[Any] = MongoClient(uri, **client_kwargs)
    return client, client[database_name]


def get_db() -> Database[Any]:
    """Return the active MongoDB database attached to the Flask application."""
    db = current_app.extensions.get("mongo_db")
    if db is None:
        raise RuntimeError("MongoDB database is not initialized on Flask application.")
    return db
