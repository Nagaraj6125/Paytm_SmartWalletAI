"""Pydantic schemas for direct profile creation and switching (no login/OTP)."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal, Optional

from pydantic import BaseModel, Field


class CreateCustomerProfileRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = Field(default=None, max_length=255)
    city: Optional[str] = Field(default=None, max_length=100)
    age_group: Optional[str] = Field(default=None, max_length=30)
    preferred_category: Optional[str] = Field(default="Food", max_length=50)
    initial_balance: Decimal = Field(default=Decimal("0.00"), ge=0)
    monthly_budget: Optional[Decimal] = Field(default=None, gt=0)


class CreateMerchantProfileRequest(BaseModel):
    owner_name: str = Field(..., min_length=2, max_length=120)
    business_name: str = Field(..., min_length=2, max_length=150)
    business_category: str = Field(default="Food", min_length=2, max_length=50)
    business_description: Optional[str] = Field(default=None, max_length=1000)
    business_address: Optional[str] = Field(default=None, max_length=255)
    contact_phone: Optional[str] = Field(default=None, max_length=30)
    email: Optional[str] = Field(default=None, max_length=255)


class ProfileSummary(BaseModel):
    id: str
    full_name: str
    email: str
    role: Literal["customer", "merchant"]
    is_verified: bool = True
    is_active: bool = True
    city: Optional[str] = None
    preferred_category: Optional[str] = None
    wallet_balance: Optional[Decimal] = None
    business_name: Optional[str] = None
    business_category: Optional[str] = None
    created_at: datetime
