"""Pydantic schemas for SmartWallet AI Growth Features."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field


# --- Feature 1: Pass the Treat (Viral Referral Coupons) ---

class ReferralCouponResponse(BaseModel):
    id: str
    code: str
    merchant_id: str
    merchant_name: str
    merchant_category: str
    friend_discount_amount: Decimal
    referrer_reward_amount: Decimal
    min_spend_amount: Decimal
    status: str
    referrer_reward_credited: bool
    claimed_at: Optional[datetime] = None
    expires_at: datetime
    created_at: datetime


class MerchantGrowthSettingsRequest(BaseModel):
    referral_enabled: bool = True
    friend_discount_amount: Decimal = Field(..., gt=0, le=5000)
    referrer_reward_amount: Decimal = Field(..., ge=0, le=5000)
    min_qualifying_spend: Decimal = Field(..., ge=0, le=50000)


class MerchantGrowthSettingsResponse(BaseModel):
    referral_enabled: bool
    friend_discount_amount: Decimal
    referrer_reward_amount: Decimal
    min_qualifying_spend: Decimal
    total_coupons_issued: int
    total_coupons_claimed: int
    new_customers_acquired: int
    total_referral_revenue: Decimal


class ClaimCodeRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=24)


class ClaimCodeResponse(BaseModel):
    code: str
    reward_type: str  # REFERRAL | COMBO
    merchant_name: str
    discount_amount: Decimal
    message: str


# --- Feature 2: Neighborhood Combo Swaps ---

class NeighborhoodComboCreateRequest(BaseModel):
    partner_merchant_id: str = Field(..., min_length=1, max_length=36)
    title: str = Field(..., min_length=3, max_length=150)
    description: Optional[str] = Field(default=None, max_length=400)
    discount_amount: Decimal = Field(..., gt=0, le=5000)
    min_partner_spend: Decimal = Field(default=Decimal("100.00"), ge=0)
    valid_hours: int = Field(default=2, ge=1, le=168)


class NeighborhoodComboResponse(BaseModel):
    id: str
    trigger_merchant_id: str
    trigger_merchant_name: str
    partner_merchant_id: str
    partner_merchant_name: str
    partner_category: str
    title: str
    description: Optional[str] = None
    discount_amount: Decimal
    min_partner_spend: Decimal
    valid_hours: int
    is_active: bool
    swap_count: int
    created_at: datetime


class ComboPassResponse(BaseModel):
    id: str
    pass_code: str
    title: str
    trigger_merchant_name: str
    partner_merchant_id: str
    partner_merchant_name: str
    partner_category: str
    discount_amount: Decimal
    min_partner_spend: Decimal
    status: str
    expires_at: datetime
    redeemed_at: Optional[datetime] = None
    created_at: datetime


# --- Feature 3: Dead-Hour Filler AI Flash Offers ---

class FlashOfferCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    category: Optional[str] = Field(default=None, max_length=50)
    discount_amount: Decimal = Field(..., gt=0, le=5000)
    min_spend_amount: Decimal = Field(default=Decimal("100.00"), ge=0)
    start_hour: int = Field(default=14, ge=0, le=23)
    end_hour: int = Field(default=17, ge=0, le=23)
    max_claims: int = Field(default=20, ge=1, le=500)
    target_segment: str = Field(default="All Nearby Users", max_length=80)
    soundbox_message: Optional[str] = Field(default=None, max_length=255)
    valid_days: int = Field(default=7, ge=1, le=90)


class FlashOfferResponse(BaseModel):
    id: str
    merchant_id: str
    merchant_name: str
    title: str
    category: str
    discount_amount: Decimal
    min_spend_amount: Decimal
    start_hour: int
    end_hour: int
    window_label: str
    max_claims: int
    claimed_count: int
    remaining_slots: int
    target_segment: str
    soundbox_message: str
    is_active: bool
    already_claimed: bool = False
    claim_code: Optional[str] = None
    in_active_window: bool = False
    matches_user_habit: bool = False
    expires_at: datetime
    created_at: datetime


class FlashClaimResponse(BaseModel):
    flash_offer_id: str
    claim_code: str
    merchant_name: str
    title: str
    discount_amount: Decimal
    soundbox_message: str
    claimed_count: int
    max_claims: int


# --- Feature 4 & 5: Safe-to-Spend Today & Silent Drain Watchdog ---

class RecurringBillCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    category: str = Field(default="Utilities", max_length=50)
    amount: Decimal = Field(..., gt=0, le=500000)
    previous_amount: Optional[Decimal] = Field(default=None, gt=0, le=500000)
    billing_day: int = Field(default=1, ge=1, le=28)
    is_unused_flagged: bool = False


class RecurringBillUpdateRequest(BaseModel):
    amount: Optional[Decimal] = Field(default=None, gt=0, le=500000)
    status: Optional[str] = Field(default=None, pattern=r"^(ACTIVE|PAUSED|CANCELLED)$")
    is_unused_flagged: Optional[bool] = None
    billing_day: Optional[int] = Field(default=None, ge=1, le=28)


class RecurringBillResponse(BaseModel):
    id: str
    name: str
    category: str
    amount: Decimal
    previous_amount: Optional[Decimal] = None
    price_hike_amount: Decimal = Decimal("0.00")
    price_hike_pct: float = 0.0
    billing_day: int
    days_until_due: int
    due_soon: bool
    status: str
    is_unused_flagged: bool
    created_at: datetime


class WatchdogAlert(BaseModel):
    id: str
    alert_type: str  # PRICE_HIKE | RENEWAL_SOON | UNUSED_SUB | AUTO_DETECTED_HIKE
    severity: str    # high | medium | info
    title: str
    message: str
    potential_saving: Decimal = Decimal("0.00")


class SafeToSpendResponse(BaseModel):
    basis: str  # "monthly_budget" | "wallet_balance"
    available_pool: Decimal
    upcoming_bills_total: Decimal
    net_spendable: Decimal
    days_remaining_in_month: int
    safe_daily_spend: Decimal
    weekday_allowance: Decimal
    weekend_allowance: Decimal
    spent_today: Decimal
    left_today: Decimal
    spent_this_month: Decimal
    monthly_budget: Optional[Decimal] = None
    runway_status: str  # COMFORTABLE | CAUTION | TIGHT | EXCEEDED
    headline: str
    guidance: str
    upcoming_bills_count: int
    potential_monthly_savings: Decimal


class WatchdogSummaryResponse(BaseModel):
    safe_to_spend: SafeToSpendResponse
    recurring_bills: List[RecurringBillResponse]
    alerts: List[WatchdogAlert]
    total_active_monthly_bills: Decimal
    potential_monthly_savings: Decimal


class UnlockedRewardsSummary(BaseModel):
    referral_coupon: Optional[ReferralCouponResponse] = None
    combo_pass: Optional[ComboPassResponse] = None
    applied_code_message: Optional[str] = None
    discount_credited: Decimal = Decimal("0.00")


class CustomerGrowthHubResponse(BaseModel):
    my_referral_coupons: List[ReferralCouponResponse]
    friends_converted: int
    referral_earnings: Decimal
    combo_passes: List[ComboPassResponse]
    flash_offers: List[FlashOfferResponse]
    safe_to_spend: SafeToSpendResponse
    alerts_count: int


class MerchantGrowthHubResponse(BaseModel):
    settings: MerchantGrowthSettingsResponse
    issued_coupons: List[ReferralCouponResponse]
    combos: List[NeighborhoodComboResponse]
    flash_offers: List[FlashOfferResponse]
    available_partners: List[dict]



# --- Feature 6: Pre-PIN Smart Intercept ---

class InterceptAlternative(BaseModel):
    merchant_id: str
    merchant_name: str
    category: str
    deal_title: str
    estimated_spend: Decimal
    estimated_savings: Decimal
    source_type: str  # FLASH_OFFER | MERCHANT_OFFER


class PrePinInterceptResponse(BaseModel):
    amount: Decimal
    safe_daily_spend: Decimal
    left_today: Decimal
    days_of_allowance_used: float
    is_over_daily_safe: bool
    overage_amount: Decimal
    status: str  # SAFE | OVER_DAILY_LIMIT
    headline: str
    guidance: str
    unlock_preview: Optional[str] = None
    alternatives: List[InterceptAlternative] = []
