"""Profile creation and selection endpoints (replaces login/OTP auth)."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.profile import (
    CreateCustomerProfileRequest,
    CreateMerchantProfileRequest,
    ProfileSummary,
)
from app.services import profile_service

router = APIRouter(prefix="/profiles", tags=["Profiles"])


@router.get("", response_model=List[ProfileSummary])
def get_profiles(db: Session = Depends(get_db)):
    return profile_service.list_profiles(db)


@router.post("/customer", response_model=ProfileSummary, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CreateCustomerProfileRequest, db: Session = Depends(get_db)):
    return profile_service.create_customer_profile(db, payload)


@router.post("/merchant", response_model=ProfileSummary, status_code=status.HTTP_201_CREATED)
def create_merchant(payload: CreateMerchantProfileRequest, db: Session = Depends(get_db)):
    return profile_service.create_merchant_profile(db, payload)


@router.delete("/{profile_id}", response_model=MessageResponse)
def remove_profile(profile_id: str, db: Session = Depends(get_db)):
    user = db.get(User, profile_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found.")
    user.is_active = False
    db.commit()
    return MessageResponse(message="Profile removed.")
