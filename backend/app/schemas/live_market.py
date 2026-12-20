"""Pydantic schemas for Flip-the-Menu Reverse Auctions & Crowd-Drop Pricing."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field


# --- Feature A: Flip-the-Menu Reverse Auction ---

class DemandCreateRequest(BaseModel):
    category: str = Field(default="Food", min_length=2, max_length=50)
    budget_amount: Decimal = Field(..., gt=0, le=50000)
    craving_note: str = Field(..., min_length=3, max_length=200)
    radius_km: float = Field(default=1.0, ge=0.2, le=10.0)
    duration_minutes: int = Field(default=30, ge=5, le=180)


class MerchantBidCreateRequest(BaseModel):
    offer_title: str = Field(..., min_length=3, max_length=160)
    bid_price: Decimal = Field(..., gt=0, le=50000)
    original_price: Optional[Decimal] = Field(default=None, gt=0, le=50000)
    slots_available: int = Field(default=5, ge=1, le=200)
    pickup_minutes: int = Field(default=15, ge=5, le=120)


class MerchantBidResponse(BaseModel):
    id: str
    demand_id: str
    merchant_id: str
    merchant_name: str
    merchant_category: str
    offer_title: str
    bid_price: Decimal
    original_price: Optional[Decimal] = None
    savings_amount: Decimal = Decimal("0.00")
    slots_available: int
    pickup_minutes: int
    status: str
    created_at: datetime


class DemandResponse(BaseModel):
    id: str
    customer_id: str
    category: str
    budget_amount: Decimal
    craving_note: str
    radius_km: float
    status: str
    accepted_bid_id: Optional[str] = None
    expires_at: datetime
    created_at: datetime
    bids: List[MerchantBidResponse] = []
    bid_count: int = 0


class DemandPoolBucket(BaseModel):
    category: str
    min_budget: Decimal
    max_budget: Decimal
    active_buyers: int


class MerchantAuctionBoardResponse(BaseModel):
    open_demands: List[DemandResponse]
    demand_pools: List[DemandPoolBucket]
    my_bids_count: int
    my_accepted_bids: int


class AcceptBidResponse(BaseModel):
    demand_id: str
    bid_id: str
    merchant_name: str
    offer_title: str
    amount_paid: Decimal
    closing_balance: Decimal
    reference_code: str
    message: str


# --- Feature B: Crowd-Drop Pricing ---

class CrowdDropCampaignCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    category: Optional[str] = Field(default=None, max_length=50)
    min_spend_amount: Decimal = Field(default=Decimal("100.00"), ge=0, le=50000)
    window_minutes: int = Field(default=15, ge=5, le=180)
    tier1_count: int = Field(default=2, ge=2, le=50)
    tier1_cashback: Decimal = Field(default=Decimal("15.00"), gt=0, le=5000)
    tier2_count: int = Field(default=3, ge=2, le=100)
    tier2_cashback: Decimal = Field(default=Decimal("25.00"), gt=0, le=5000)
    tier3_count: int = Field(default=5, ge=2, le=200)
    tier3_cashback: Decimal = Field(default=Decimal("40.00"), gt=0, le=5000)


class CrowdDropCampaignResponse(BaseModel):
    id: str
    merchant_id: str
    merchant_name: str
    title: str
    category: str
    min_spend_amount: Decimal
    window_minutes: int
    tier1_count: int
    tier1_cashback: Decimal
    tier2_count: int
    tier2_cashback: Decimal
    tier3_count: int
    tier3_cashback: Decimal
    is_active: bool
    live_sessions_count: int = 0
    total_participants: int = 0
    created_at: datetime


class CrowdDropStartRequest(BaseModel):
    amount: Decimal = Field(..., gt=0, le=50000)


class CrowdDropJoinRequest(BaseModel):
    join_code: str = Field(..., min_length=4, max_length=24)
    amount: Decimal = Field(..., gt=0, le=50000)


class CrowdDropParticipantView(BaseModel):
    first_name: str
    amount_paid: Decimal
    cashback_credited: Decimal
    joined_at: datetime


class CrowdDropSessionResponse(BaseModel):
    id: str
    campaign_id: str
    campaign_title: str
    merchant_id: str
    merchant_name: str
    category: str
    min_spend_amount: Decimal
    join_code: str
    current_level: int
    participant_count: int
    current_cashback_each: Decimal
    next_tier_target: Optional[int] = None
    next_tier_cashback: Optional[Decimal] = None
    buyers_needed_for_next: int = 0
    tier1_count: int
    tier1_cashback: Decimal
    tier2_count: int
    tier2_cashback: Decimal
    tier3_count: int
    tier3_cashback: Decimal
    status: str
    already_joined: bool = False
    leveled_up: bool = False
    soundbox_message: Optional[str] = None
    expires_at: datetime
    created_at: datetime
    participants: List[CrowdDropParticipantView] = []


class CrowdDropActionResponse(BaseModel):
    session: CrowdDropSessionResponse
    transaction_reference: str
    closing_balance: Decimal
    cashback_credited_now: Decimal
    all_participants_rewarded: int
    leveled_up: bool
    soundbox_message: str
    message: str


class CustomerLiveMarketResponse(BaseModel):
    my_demands: List[DemandResponse]
    active_campaigns: List[CrowdDropCampaignResponse]
    live_sessions: List[CrowdDropSessionResponse]


class MerchantLiveMarketResponse(BaseModel):
    auction_board: MerchantAuctionBoardResponse
    campaigns: List[CrowdDropCampaignResponse]
    active_sessions: List[CrowdDropSessionResponse]
