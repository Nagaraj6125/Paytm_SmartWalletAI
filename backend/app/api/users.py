"""Active profile identity and deactivation endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse, UserSummary
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserSummary)
def get_me(current_user: User = Depends(get_current_user)):
    return UserSummary(
        id=current_user.id,
        full_name=current_user.full_name,
        email=current_user.email,
        role=current_user.role,
        is_verified=current_user.is_verified,
        is_active=current_user.is_active,
    )


@router.post("/me/deactivate", response_model=MessageResponse)
def deactivate_account(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deactivate the active user profile."""
    current_user.is_active = False
    record_audit_log(
        db,
        action="ACCOUNT_DEACTIVATED",
        resource_type="user",
        resource_id=current_user.id,
        user_id=current_user.id,
    )
    db.commit()
    return MessageResponse(message="Profile has been deactivated.")
