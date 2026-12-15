from __future__ import annotations

import random
import time
from collections.abc import Callable
from typing import Any, TypeVar

from pymongo.client_session import ClientSession
from pymongo.errors import ConnectionFailure, OperationFailure, PyMongoError, WTimeoutError

from .errors import ApiError

_T = TypeVar("_T")

_REPLICA_OR_SHARDED_TOPOLOGIES = frozenset(
    {"ReplicaSetWithPrimary", "ReplicaSetNoPrimary", "Sharded", "LoadBalanced"}
)

# Standard MongoDB write conflict error code (even if mocked without errorLabels).
WRITE_CONFLICT_ERROR_CODE = 112


class _TxRetryExhausted(Exception):
    """Internal control exception used to stop bounded retries without looping for 120s."""

    def __init__(self, cause: BaseException) -> None:
        super().__init__(str(cause))
        self.cause = cause


def supports_transactions(client: Any) -> bool:
    """Return True only when connected to a multi-document transaction-capable MongoDB deployment."""
    if client is None:
        return False
    try:
        topo = str(getattr(getattr(client, "topology_description", None), "topology_type_name", ""))
        return topo in _REPLICA_OR_SHARDED_TOPOLOGIES
    except Exception:
        return False


def is_unsupported_transaction_error(exc: BaseException) -> bool:
    """Detect server errors indicating the connected topology does not support transactions."""
    msg = str(exc).lower()
    return (
        "transaction numbers are only allowed" in msg
        or "sessions are not supported" in msg
        or "does not support retryable" in msg
    )


def _is_transient_tx_error(exc: BaseException) -> bool:
    if not isinstance(exc, PyMongoError):
        return False
    return bool(
        exc.has_error_label("TransientTransactionError")
        or getattr(exc, "code", None) == WRITE_CONFLICT_ERROR_CODE
    )


def _is_unknown_commit_error(exc: BaseException) -> bool:
    # pyrefly: ignore[unnecessary-type-conversion]
    return isinstance(exc, PyMongoError) and bool(
        exc.has_error_label("UnknownTransactionCommitResult")
    )


def _raise_for_exhausted_tx_error(cause: BaseException) -> None:
    if isinstance(cause, OperationFailure) and (
        getattr(cause, "code", None) == WRITE_CONFLICT_ERROR_CODE
        or (
            cause.has_error_label("TransientTransactionError")
            and "writeconflict" in str(cause).lower()
        )
    ):
        raise ApiError(
            "Operation conflicted with a concurrent update. Please review and retry.",
            status_code=409,
            code="CONCURRENT_TRANSACTION_CONFLICT",
        ) from cause
    raise cause


def _run_manual_tx_retry_loop(
    session: Any,
    callback: Callable[[Any], _T],
    *,
    max_attempts: int,
    base_backoff_s: float,
) -> _T:
    """
    Transaction retry loop matching MongoDB's spec for mock/non-ClientSession drivers
    (handles TransientTransactionError / WriteConflict and UnknownTransactionCommitResult).
    """
    last_error: BaseException | None = None
    for attempt in range(1, max_attempts + 1):
        if attempt > 1 and base_backoff_s > 0:
            time.sleep(random.uniform(0.0, base_backoff_s * (1.5 ** (attempt - 1))))

        try:
            with session.start_transaction():
                result = callback(session)
        except Exception as exc:
            if is_unsupported_transaction_error(exc):
                raise
            if _is_transient_tx_error(exc):
                last_error = exc
                if attempt < max_attempts:
                    continue
                _raise_for_exhausted_tx_error(exc)
            if _is_unknown_commit_error(exc):
                last_error = exc
                # Unknown commit error on __exit__ / commit: retry commit if supported, else fail closed.
                commit_fn = getattr(session, "commit_transaction", None)
                if callable(commit_fn):
                    for commit_attempt in range(attempt + 1, max_attempts + 1):
                        if base_backoff_s > 0:
                            time.sleep(base_backoff_s)
                        try:
                            commit_fn()
                            return result  # type: ignore[possibly-undefined]
                        except Exception as commit_exc:
                            last_error = commit_exc
                            if _is_unknown_commit_error(commit_exc) and commit_attempt < max_attempts:
                                continue
                            if _is_transient_tx_error(commit_exc):
                                break
                            raise
                raise exc
            raise
        else:
            return result

    assert last_error is not None
    _raise_for_exhausted_tx_error(last_error)
    raise AssertionError("unreachable")  # pragma: no cover


def run_mongo_transaction(
    mongo_client: Any,
    callback: Callable[[Any], _T],
    *,
    max_attempts: int = 5,
    base_backoff_s: float = 0.01,
) -> _T:
    """
    Execute `callback(session)` inside a multi-document MongoDB transaction with
    bounded retry handling for `TransientTransactionError`, `WriteConflict` (112),
    and `UnknownTransactionCommitResult`.

    Uses PyMongo's native `ClientSession.with_transaction()` for genuine PyMongo
    sessions, and a spec-compatible bounded loop for custom/mocked test sessions.
    """
    with mongo_client.start_session() as session:
        if isinstance(session, ClientSession):
            attempts = 0
            last_transient: BaseException | None = None

            def bounded_callback(active_session: ClientSession) -> _T:
                nonlocal attempts, last_transient
                attempts += 1
                try:
                    return callback(active_session)
                # pyrefly: ignore[unreachable-except-clause]
                except (OperationFailure, ConnectionFailure, WTimeoutError, PyMongoError) as exc:
                    if is_unsupported_transaction_error(exc):
                        raise
                    if _is_transient_tx_error(exc):
                        last_transient = exc
                        # Ensure PyMongo recognizes WriteConflict (code 112) as TransientTransactionError
                        if not exc.has_error_label("TransientTransactionError") and hasattr(
                            exc, "_add_error_label"
                        ):
                            exc._add_error_label("TransientTransactionError")
                        if attempts >= max_attempts:
                            raise _TxRetryExhausted(exc) from exc
                    raise

            try:
                return session.with_transaction(bounded_callback)
            except _TxRetryExhausted as exhausted:
                _raise_for_exhausted_tx_error(exhausted.cause)
            except PyMongoError as exc:
                if _is_transient_tx_error(exc) or _is_unknown_commit_error(exc):
                    _raise_for_exhausted_tx_error(last_transient or exc)
                raise

        return _run_manual_tx_retry_loop(
            session,
            callback,
            max_attempts=max_attempts,
            base_backoff_s=base_backoff_s,
        )
