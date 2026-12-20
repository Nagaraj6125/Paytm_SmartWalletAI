"""Direct profile creation, listing, and removal service (no login/OTP)."""

from __future__ import annotations

import secrets
from datetime import datetime, timezone
from decimal import Decimal
from typing import List

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import CustomerProfile, MerchantProfile, User
from app.models.wallet import Wallet
from app.schemas.engagement import BudgetUpsertRequest
from app.schemas.profile import (
    CreateCustomerProfileRequest,
    CreateMerchantProfileRequest,
    ProfileSummary,
)
from app.schemas.wallet import TopUpRequest
from app.services.audit_service import record_audit_log
from app.services.budget_service import upsert_budget
from app.services.wallet_service import topup_demo_wallet


def _resolve_profile_email(raw_email: str | None, prefix: str) -> str:
    cleaned = (raw_email or "").strip().lower()
    if cleaned and "@" in cleaned:
        return cleaned
    return f"{prefix}-{secrets.token_hex(6)}@profile.smartwallet.local"


def _to_profile_summary(db: Session, user: User) -> ProfileSummary:
    if user.role == "customer":
        cp = db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == user.id))
        wallet = db.scalar(select(Wallet).where(Wallet.user_id == user.id))
        return ProfileSummary(
            id=user.id,
            full_name=user.full_name,
            email=user.email,
            role="customer",
            is_verified=user.is_verified,
            is_active=user.is_active,
            city=cp.city if cp else None,
            preferred_category=cp.preferred_category if cp else None,
            wallet_balance=Decimal(wallet.balance) if wallet else Decimal("0.00"),
            created_at=user.created_at,
        )

    mp = db.scalar(select(MerchantProfile).where(MerchantProfile.user_id == user.id))
    return ProfileSummary(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role="merchant",
        is_verified=user.is_verified,
        is_active=user.is_active,
        business_name=mp.business_name if mp else None,
        business_category=mp.business_category if mp else None,
        created_at=user.created_at,
    )


def list_profiles(db: Session) -> List[ProfileSummary]:
    users = db.scalars(
        select(User).where(User.is_active.is_(True)).order_by(User.created_at.desc())
    ).all()
    return [_to_profile_summary(db, u) for u in users]


def create_customer_profile(db: Session, payload: CreateCustomerProfileRequest) -> ProfileSummary:
    email = _resolve_profile_email(payload.email, "cust")
    if payload.email and payload.email.strip():
        existing = db.scalar(select(User).where(User.email == email))
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A profile with this email already exists.",
            )

    if payload.initial_balance > settings.MAX_PAYMENT_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Initial balance cannot exceed ₹{settings.MAX_PAYMENT_LIMIT:,.2f}.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        email=email,
        password_hash="NO_LOGIN_PROFILE",
        role="customer",
        is_verified=True,
        is_active=True,
    )
    db.add(user)
    db.flush()

    cp = CustomerProfile(
        user_id=user.id,
        city=(payload.city or "").strip() or None,
        age_group=(payload.age_group or "").strip() or None,
        preferred_category=(payload.preferred_category or "Food").strip(),
    )
    wallet = Wallet(
        user_id=user.id,
        balance=Decimal("0.00"),
        currency="INR",
        max_topup_limit=settings.MAX_PAYMENT_LIMIT,
    )
    db.add(cp)
    db.add(wallet)

    record_audit_log(
        db,
        action="PROFILE_CREATED",
        resource_type="user",
        resource_id=user.id,
        user_id=user.id,
        details={"role": "customer"},
    )
    db.commit()
    db.refresh(user)

    # Record opening balance through the append-only wallet ledger so accounting stays 100% consistent
    if payload.initial_balance > Decimal("0.00"):
        topup_demo_wallet(
            db,
            user,
            TopUpRequest(
                amount=payload.initial_balance,
                idempotency_key=f"init-{user.id}",
                note="Initial Profile Opening Balance",
            ),
        )

    if payload.monthly_budget is not None and payload.monthly_budget > Decimal("0.00"):
        month_key = datetime.now(timezone.utc).strftime("%Y-%m")
        upsert_budget(
            db,
            user,
            BudgetUpsertRequest(
                month_key=month_key,
                category="ALL",
                budget_amount=payload.monthly_budget,
                warning_threshold_pct=80,
            ),
        )

    return _to_profile_summary(db, user)


def create_merchant_profile(db: Session, payload: CreateMerchantProfileRequest) -> ProfileSummary:
    email = _resolve_profile_email(payload.email, "merch")
    if payload.email and payload.email.strip():
        existing = db.scalar(select(User).where(User.email == email))
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A profile with this email already exists.",
            )

    user = User(
        full_name=payload.owner_name.strip(),
        email=email,
        password_hash="NO_LOGIN_PROFILE",
        role="merchant",
        is_verified=True,
        is_active=True,
    )
    db.add(user)
    db.flush()

    mp = MerchantProfile(
        user_id=user.id,
        business_name=payload.business_name.strip(),
        business_category=payload.business_category.strip(),
        business_description=(payload.business_description or "").strip() or None,
        business_address=(payload.business_address or "").strip() or None,
        contact_phone=(payload.contact_phone or "").strip() or None,
        contact_email=email if not email.endswith(".local") else None,
    )
    db.add(mp)

    record_audit_log(
        db,
        action="PROFILE_CREATED",
        resource_type="user",
        resource_id=user.id,
        user_id=user.id,
        details={"role": "merchant", "business_name": mp.business_name},
    )
    db.commit()
    db.refresh(user)
    return _to_profile_summary(db, user)
