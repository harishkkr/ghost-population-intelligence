"""Supabase JWT verification, rate limiting, and role-based access helpers for FastAPI."""

from __future__ import annotations

import os
import time
from collections import defaultdict, deque
from typing import Any

import httpx
import jwt
from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_JWT_SECRET = os.environ.get("SUPABASE_JWT_SECRET", "").strip()
GPI_REQUIRE_AUTH = os.environ.get("GPI_REQUIRE_AUTH", "false").strip().lower() == "true"

_bearer_scheme = HTTPBearer(auto_error=False)
_jwks_cache: dict[str, Any] | None = None
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


def is_supabase_backend_configured() -> bool:
    """Return True when Supabase JWT verification credentials are configured."""
    return bool(SUPABASE_JWT_SECRET or SUPABASE_URL)


def rate_limit_auth(request: Request, max_requests: int = 30, window_seconds: int = 60) -> None:
    """Simple sliding-window per-IP rate limiter for auth-sensitive endpoints."""
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _rate_buckets[client_ip]
    while bucket and (now - bucket[0]) > window_seconds:
        bucket.popleft()
    if len(bucket) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication requests. Please retry shortly.",
        )
    bucket.append(now)


def _fetch_jwks() -> dict[str, Any] | None:
    global _jwks_cache
    if _jwks_cache is not None:
        return _jwks_cache
    if not SUPABASE_URL:
        return None
    try:
        res = httpx.get(f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json", timeout=5.0)
        if res.status_code == 200:
            _jwks_cache = res.json()
            return _jwks_cache
    except Exception:
        return None
    return None


def verify_supabase_token(token: str) -> dict[str, Any]:
    """Verify a Supabase access token (signature, issuer, expiry, audience) and return normalized claims."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing bearer authentication token.",
        )

    expected_issuer = f"{SUPABASE_URL}/auth/v1" if SUPABASE_URL else None
    decode_options = {"require": ["exp", "sub"]}
    payload: dict[str, Any] | None = None
    last_err: Exception | None = None

    if SUPABASE_JWT_SECRET:
        try:
            payload = jwt.decode(
                token,
                SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",
                issuer=expected_issuer,
                options=decode_options,
            )
        except Exception as exc:
            last_err = exc

    if payload is None and SUPABASE_URL:
        jwks_data = _fetch_jwks()
        if jwks_data and jwks_data.get("keys"):
            try:
                header = jwt.get_unverified_header(token)
                kid = header.get("kid")
                matching = [k for k in jwks_data["keys"] if not kid or k.get("kid") == kid]
                if matching:
                    alg = matching[0].get("alg", "RS256")
                    public_key = jwt.PyJWK.from_dict(matching[0]).key
                    payload = jwt.decode(
                        token,
                        public_key,
                        algorithms=[alg],
                        audience="authenticated",
                        issuer=expected_issuer,
                        options=decode_options,
                    )
            except Exception as exc:
                last_err = exc

    if payload is None:
        detail = (
            "Invalid or expired authentication token."
            if last_err
            else "Authentication verification failed: Supabase JWT settings are not configured on the backend."
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=detail,
        )

    # Never grant admin privileges automatically to normal users.
    app_meta = payload.get("app_metadata") or {}
    explicit_role = app_meta.get("role")
    role = "admin" if explicit_role == "admin" else "observer"

    return {
        "sub": payload.get("sub"),
        "email": payload.get("email"),
        "role": role,
        "aud": payload.get("aud"),
    }


def require_authenticated_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> dict[str, Any]:
    """Strict FastAPI dependency requiring a verified Supabase JWT."""
    rate_limit_auth(request)
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid Bearer token.",
        )
    return verify_supabase_token(credentials.credentials)


def optional_or_enforced_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> dict[str, Any] | None:
    """Verify token if provided; require it whenever GPI_REQUIRE_AUTH=true or Supabase backend is configured."""
    if credentials and credentials.credentials:
        return verify_supabase_token(credentials.credentials)
    if GPI_REQUIRE_AUTH or is_supabase_backend_configured():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required for this operational endpoint.",
        )
    return None
