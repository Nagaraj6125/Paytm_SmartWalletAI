"""Customer profile endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_customer
from app.database.session import get_db
from app.models.user import CustomerProfile, User
from app.schemas.user import CustomerProfileResponse, CustomerProfileUpdate
from app.services.audit_service import record_audit_log

router = APIRouter(prefix="/customers", tags=["Customers"])


@router.get("/profile", response_model=CustomerProfileResponse)
def get_customer_profile(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == customer.id))
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer profile not found.")
    return CustomerProfileResponse(
        id=profile.id,
        user_id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
        phone=profile.phone,
        city=profile.city,
        age_group=profile.age_group,
        preferred_category=profile.preferred_category,
        is_active=customer.is_active,
        created_at=profile.created_at,
    )


@router.put("/profile", response_model=CustomerProfileResponse)
def update_customer_profile(
    payload: CustomerProfileUpdate,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    profile = db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == customer.id))
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer profile not found.")

    if payload.full_name is not None:
        customer.full_name = payload.full_name.strip()
    if payload.phone is not None:
        profile.phone = payload.phone.strip() or None
    if payload.city is not None:
        profile.city = payload.city.strip() or None
    if payload.age_group is not None:
        profile.age_group = payload.age_group.strip() or None
    if payload.preferred_category is not None:
        profile.preferred_category = payload.preferred_category.strip() or None

    record_audit_log(
        db,
        action="CUSTOMER_PROFILE_UPDATED",
        resource_type="customer_profile",
        resource_id=profile.id,
        user_id=customer.id,
    )
    db.commit()
    db.refresh(profile)
    db.refresh(customer)

    return CustomerProfileResponse(
        id=profile.id,
        user_id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
        phone=profile.phone,
        city=profile.city,
        age_group=profile.age_group,
        preferred_category=profile.preferred_category,
        is_active=customer.is_active,
        created_at=profile.created_at,
    )
