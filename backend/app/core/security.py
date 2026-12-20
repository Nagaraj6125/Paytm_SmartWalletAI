"""Argon2 password hashing, JWT token handling, and cryptographic token hashing."""

from __future__ import annotations

import hashlib
import re
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Tuple

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import settings

_ph = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)

PASSWORD_POLICY_REGEX = re.compile(
    r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,128}$"
)


def validate_password_strength(password: str) -> Tuple[bool, str]:
    """Enforce strong password requirements."""
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not PASSWORD_POLICY_REGEX.match(password):
        return (
            False,
            "Password must include uppercase, lowercase, a digit, and a special character.",
        )
    return True, ""


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _ph.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against an Argon2 hash."""
    try:
        return _ph.verify(password_hash, plain_password)
    except (VerifyMismatchError, Exception):
        return False


def generate_raw_token() -> str:
    """Generate a high-entropy URL-safe random token."""
    return secrets.token_urlsafe(32)


def generate_numeric_otp(length: int = 6) -> str:
    """Generate a cryptographically secure numeric OTP (default 6 digits)."""
    if length < 4 or length > 10:
        raise ValueError("OTP length must be between 4 and 10 digits.")
    lower = 10 ** (length - 1)
    upper = (10**length) - lower
    return str(lower + secrets.randbelow(upper))


def hash_token(raw_token: str) -> str:
    """Hash a raw token with SHA-256 before database storage."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(
    user_id: str,
    role: str,
    email: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Mint a signed JWT access token."""
    now = datetime.now(timezone.utc)
    expire = now + (expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES))
    payload: Dict[str, Any] = {
        "sub": user_id,
        "role": role,
        "email": email,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    """Decode and validate a JWT access token."""
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )
    if payload.get("type") != "access" or not payload.get("sub"):
        raise jwt.InvalidTokenError("Invalid access token type.")
    return payload
