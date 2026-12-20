"""Merchant profile and customer-facing merchant directory endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.schemas.user import (
    MerchantProfileResponse,
    MerchantProfileUpdate,
    MerchantPublicDirectoryItem,
)
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/merchants", tags=["Merchants"])


@router.get("/directory", response_model=List[MerchantPublicDirectoryItem])
def list_registered_merchants(
    search: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Browse active registered merchants for simulated payments."""
    stmt = (
        select(MerchantProfile)
        .join(User, MerchantProfile.user_id == User.id)
        .where(User.is_active.is_(True))
        .order_by(MerchantProfile.business_name.asc())
    )
    merchants = db.scalars(stmt).all()
    results = []
    q_lower = search.strip().lower() if search else None
    cat_lower = category.strip().lower() if category and category != "ALL" else None
    for m in merchants:
        if q_lower and q_lower not in m.business_name.lower() and q_lower not in m.business_category.lower():
            continue
        if cat_lower and m.business_category.lower() != cat_lower:
            continue
        results.append(
            MerchantPublicDirectoryItem(
                merchant_id=m.id,
                business_name=m.business_name,
                business_category=m.business_category,
                business_description=m.business_description,
                business_address=m.business_address,
            )
        )
    return results


@router.get("/profile", response_model=MerchantProfileResponse)
def get_merchant_profile(
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
):
    user, merchant = merchant_ctx
    return MerchantProfileResponse(
        id=merchant.id,
        user_id=user.id,
        owner_name=user.full_name,
        email=user.email,
        business_name=merchant.business_name,
        business_category=merchant.business_category,
        business_description=merchant.business_description,
        business_address=merchant.business_address,
        contact_phone=merchant.contact_phone,
        contact_email=merchant.contact_email,
        is_active=user.is_active,
        created_at=merchant.created_at,
    )


@router.put("/profile", response_model=MerchantProfileResponse)
def update_merchant_profile(
    payload: MerchantProfileUpdate,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    user, merchant = merchant_ctx
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.business_name is not None:
        merchant.business_name = payload.business_name.strip()
    if payload.business_category is not None:
        merchant.business_category = payload.business_category.strip()
    if payload.business_description is not None:
        merchant.business_description = payload.business_description.strip() or None
    if payload.business_address is not None:
        merchant.business_address = payload.business_address.strip() or None
    if payload.contact_phone is not None:
        merchant.contact_phone = payload.contact_phone.strip() or None
    if payload.contact_email is not None:
        merchant.contact_email = str(payload.contact_email).strip().lower()

    record_audit_log(
        db,
        action="MERCHANT_PROFILE_UPDATED",
        resource_type="merchant_profile",
        resource_id=merchant.id,
        user_id=user.id,
    )
    db.commit()
    db.refresh(merchant)
    db.refresh(user)

    return MerchantProfileResponse(
        id=merchant.id,
        user_id=user.id,
        owner_name=user.full_name,
        email=user.email,
        business_name=merchant.business_name,
        business_category=merchant.business_category,
        business_description=merchant.business_description,
        business_address=merchant.business_address,
        contact_phone=merchant.contact_phone,
        contact_email=merchant.contact_email,
        is_active=user.is_active,
        created_at=merchant.created_at,
    )
