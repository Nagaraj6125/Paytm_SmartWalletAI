"""Customer simulated offer redemption endpoints."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import require_customer
from app.database.session import get_db
from app.models.user import User
from app.schemas.engagement import RedemptionResponse
from app.services import offer_service

router = APIRouter(prefix="/redemptions", tags=["Redemptions"])


@router.post("/{offer_id}", response_model=RedemptionResponse, status_code=status.HTTP_201_CREATED)
def redeem_offer(
    offer_id: str,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return offer_service.redeem_customer_offer(db, customer, offer_id)


@router.get("", response_model=List[RedemptionResponse])
def list_my_redemptions(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return offer_service.list_customer_redemptions(db, customer)
