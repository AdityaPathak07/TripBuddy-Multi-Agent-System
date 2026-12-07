"""JWT authentication and password hashing helpers for TripBuddy SaaS."""

from __future__ import annotations

import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from db import get_db
from models import User

_password_hasher = PasswordHasher()
_bearer_scheme = HTTPBearer(auto_error=False)

_DEV_FALLBACK_SECRET = "tripbuddy-dev-secret-change-in-production-32chars"
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET_KEY", "").strip()
    if secret:
        return secret
    return _DEV_FALLBACK_SECRET


def _jwt_algorithm() -> str:
    return os.getenv("JWT_ALGORITHM", "HS256").strip() or "HS256"


def _jwt_expire_minutes() -> int:
    raw = os.getenv("JWT_EXPIRE_MINUTES", "1440").strip()
    try:
        minutes = int(raw)
        return max(5, minutes)
    except ValueError:
        return 1440


def is_valid_email(email: str) -> bool:
    """Return True if the email address matches a basic valid format."""
    return bool(_EMAIL_RE.match(email.strip()))


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2 hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_access_token(user_id: str, email: str) -> str:
    """Create a signed JWT access token for an authenticated user."""
    now = datetime.now(timezone.utc)
    payload: dict[str, Any] = {
        "sub": user_id,
        "email": email,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=_jwt_expire_minutes())).timestamp()),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm=_jwt_algorithm())


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token, raising 401 on invalid/expired tokens."""
    try:
        payload = jwt.decode(
            token,
            _jwt_secret(),
            algorithms=[_jwt_algorithm()],
        )
        if not isinstance(payload, dict) or not payload.get("sub"):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token.",
            )
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials.",
        ) from exc


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Return the authenticated User if a valid Bearer token is present, else None."""
    if credentials is None or not credentials.credentials:
        return None

    payload = decode_access_token(credentials.credentials)
    user_id = str(payload["sub"])
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Require a valid Bearer token and return the authenticated User."""
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = get_optional_user(credentials=credentials, db=db)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def make_user_thread_id(user_id: str, raw_thread_id: str | None = None) -> str:
    """Scope a LangGraph thread_id to a specific user_id prefix."""
    prefix = f"u_{user_id}_"
    if raw_thread_id and raw_thread_id.startswith(prefix):
        return raw_thread_id
    suffix = raw_thread_id.strip() if raw_thread_id else ""
    if not suffix:
        import uuid

        suffix = uuid.uuid4().hex
    return f"{prefix}{suffix}"


def extract_thread_owner_id(thread_id: str | None) -> str | None:
    """Extract the owning user_id from a user-scoped thread_id, if present."""
    if not thread_id or not thread_id.startswith("u_"):
        return None
    remainder = thread_id[2:]
    if "_" not in remainder:
        return None
    owner_id, _ = remainder.split("_", 1)
    return owner_id or None
