"""Merchant offer management and customer personalized offer recommendation endpoints."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import require_customer, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.schemas.engagement import (
    OfferCreateRequest,
    OfferResponse,
    OfferUpdateRequest,
    RecommendedOfferResponse,
)
from app.services import offer_service

router = APIRouter(prefix="/offers", tags=["Offers"])


@router.get("/recommended", response_model=List[RecommendedOfferResponse])
def get_recommended_offers(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return offer_service.recommend_offers_for_customer(db, customer)


@router.get("/merchant", response_model=List[OfferResponse])
def get_merchant_offers(
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return offer_service.list_merchant_offers(db, merchant)


@router.post("/merchant", response_model=OfferResponse, status_code=status.HTTP_201_CREATED)
def create_offer(
    payload: OfferCreateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return offer_service.create_merchant_offer(db, merchant, payload)


@router.patch("/merchant/{offer_id}", response_model=OfferResponse)
def update_offer(
    offer_id: str,
    payload: OfferUpdateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return offer_service.update_merchant_offer(db, merchant, offer_id, payload)
