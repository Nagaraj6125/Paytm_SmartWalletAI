"""Role-scoped customer and merchant analytics endpoints."""

from __future__ import annotations

from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_customer, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.services.analytics_service import (
    get_customer_spending_analytics,
    get_merchant_business_analytics,
)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/customer")
def customer_spending_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    category: Optional[str] = Query(default=None),
    tx_status: Optional[str] = Query(default=None, alias="status"),
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return get_customer_spending_analytics(
        db=db,
        customer=customer,
        start_date=start_date,
        end_date=end_date,
        month=month,
        category=category,
        status_filter=tx_status,
    )


@router.get("/merchant")
def merchant_business_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return get_merchant_business_analytics(
        db=db,
        merchant=merchant,
        start_date=start_date,
        end_date=end_date,
    )
