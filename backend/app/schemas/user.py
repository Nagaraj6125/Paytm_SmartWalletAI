"""User, customer profile, and merchant profile schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class CustomerProfileResponse(BaseModel):
    id: str
    user_id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    city: Optional[str] = None
    age_group: Optional[str] = None
    preferred_category: Optional[str] = None
    is_active: bool
    created_at: datetime


class CustomerProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    city: Optional[str] = Field(default=None, max_length=100)
    age_group: Optional[str] = Field(default=None, max_length=30)
    preferred_category: Optional[str] = Field(default=None, max_length=50)


class MerchantProfileResponse(BaseModel):
    id: str
    user_id: str
    owner_name: str
    email: str
    business_name: str
    business_category: str
    business_description: Optional[str] = None
    business_address: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    is_active: bool
    created_at: datetime


class MerchantProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    business_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    business_category: Optional[str] = Field(default=None, min_length=2, max_length=50)
    business_description: Optional[str] = Field(default=None, max_length=1000)
    business_address: Optional[str] = Field(default=None, max_length=255)
    contact_phone: Optional[str] = Field(default=None, max_length=30)
    contact_email: Optional[EmailStr] = None


class MerchantPublicDirectoryItem(BaseModel):
    merchant_id: str
    business_name: str
    business_category: str
    business_description: Optional[str] = None
    business_address: Optional[str] = None
