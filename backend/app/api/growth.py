"""API routes for SmartWallet AI's 5 Unique Growth & Intelligence Features."""

from __future__ import annotations

from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import require_customer, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.schemas.auth import MessageResponse
from app.schemas.growth import (
    CustomerGrowthHubResponse,
    FlashClaimResponse,
    FlashOfferCreateRequest,
    FlashOfferResponse,
    MerchantGrowthHubResponse,
    MerchantGrowthSettingsRequest,
    MerchantGrowthSettingsResponse,
    NeighborhoodComboCreateRequest,
    NeighborhoodComboResponse,
    PrePinInterceptResponse,
    RecurringBillCreateRequest,
    RecurringBillResponse,
    RecurringBillUpdateRequest,
    SafeToSpendResponse,
    WatchdogSummaryResponse,
)
from app.services import growth_service

router = APIRouter(prefix="/growth", tags=["Growth & Unique Features"])


# --- Customer Endpoints ---

@router.get("/customer/hub", response_model=CustomerGrowthHubResponse)
def get_customer_hub(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.get_customer_growth_hub(db, customer)


@router.get("/customer/safe-to-spend", response_model=SafeToSpendResponse)
def get_safe_to_spend(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.compute_watchdog_and_safe_spend(db, customer).safe_to_spend


@router.get("/customer/watchdog", response_model=WatchdogSummaryResponse)
def get_watchdog_summary(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.compute_watchdog_and_safe_spend(db, customer)


@router.post("/customer/bills", response_model=RecurringBillResponse, status_code=status.HTTP_201_CREATED)
def add_recurring_bill(
    payload: RecurringBillCreateRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.create_recurring_bill(db, customer, payload)


@router.patch("/customer/bills/{bill_id}", response_model=RecurringBillResponse)
def edit_recurring_bill(
    bill_id: str,
    payload: RecurringBillUpdateRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.update_recurring_bill(db, customer, bill_id, payload)


@router.delete("/customer/bills/{bill_id}", response_model=MessageResponse)
def remove_recurring_bill(
    bill_id: str,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    growth_service.delete_recurring_bill(db, customer, bill_id)
    return MessageResponse(message="Recurring bill removed.")


@router.post("/customer/flash/{flash_id}/claim", response_model=FlashClaimResponse)
def claim_flash(
    flash_id: str,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.claim_flash_offer(db, customer, flash_id)


@router.get("/customer/intercept-check", response_model=PrePinInterceptResponse)
def check_pre_pin_intercept(
    amount: Decimal = Query(..., gt=0),
    category: str = Query(default="Food"),
    merchant_id: Optional[str] = Query(default=None),
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return growth_service.evaluate_pre_pin_intercept(db, customer, amount, category, merchant_id)


# --- Merchant Endpoints ---

@router.get("/merchant/hub", response_model=MerchantGrowthHubResponse)
def get_merchant_hub(
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.get_merchant_growth_hub(db, merchant)


@router.put("/merchant/settings", response_model=MerchantGrowthSettingsResponse)
def save_merchant_growth_settings(
    payload: MerchantGrowthSettingsRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.update_merchant_growth_settings(db, merchant, payload)


@router.post("/merchant/combos", response_model=NeighborhoodComboResponse, status_code=status.HTTP_201_CREATED)
def add_combo(
    payload: NeighborhoodComboCreateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.create_neighborhood_combo(db, merchant, payload)


@router.patch("/merchant/combos/{combo_id}/toggle", response_model=NeighborhoodComboResponse)
def toggle_combo(
    combo_id: str,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.toggle_neighborhood_combo(db, merchant, combo_id)


@router.post("/merchant/flash", response_model=FlashOfferResponse, status_code=status.HTTP_201_CREATED)
def add_flash(
    payload: FlashOfferCreateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.create_flash_offer(db, merchant, payload)


@router.patch("/merchant/flash/{flash_id}/toggle", response_model=FlashOfferResponse)
def toggle_flash(
    flash_id: str,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return growth_service.toggle_flash_offer(db, merchant, flash_id)
