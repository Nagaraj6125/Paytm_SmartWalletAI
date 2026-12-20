"""Profile-context and role-based authorization dependencies (no login required)."""

from __future__ import annotations

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import MerchantProfile, User


def get_current_user(
    profile_id: str | None = Header(default=None, alias="X-Profile-Id"),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the active user profile from the X-Profile-Id header."""
    if not profile_id or not profile_id.strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Please create or select a profile first.",
        )

    user = db.get(User, profile_id.strip())
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected profile was not found. Please create or select a profile.",
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Profile is deactivated.")
    return user


def require_customer(current_user: User = Depends(get_current_user)) -> User:
    """Enforce customer-only route access."""
    if current_user.role != "customer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Customer profile required to access this resource.",
        )
    return current_user


def require_merchant(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> tuple[User, MerchantProfile]:
    """Enforce merchant-only route access and return user + merchant profile."""
    if current_user.role != "merchant":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Merchant profile required to access this resource.",
        )
    merchant = db.scalar(select(MerchantProfile).where(MerchantProfile.user_id == current_user.id))
    if not merchant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Merchant profile not found.")
    return current_user, merchant
