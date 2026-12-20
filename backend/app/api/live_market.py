"""API routes for Flip-the-Menu Reverse Auctions & Crowd-Drop Pricing."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import require_customer, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.schemas.live_market import (
    AcceptBidResponse,
    CrowdDropActionResponse,
    CrowdDropCampaignCreateRequest,
    CrowdDropCampaignResponse,
    CrowdDropJoinRequest,
    CrowdDropStartRequest,
    CustomerLiveMarketResponse,
    DemandCreateRequest,
    DemandResponse,
    MerchantBidCreateRequest,
    MerchantBidResponse,
    MerchantLiveMarketResponse,
)
from app.services import live_market_service

router = APIRouter(prefix="/live", tags=["Live Market & Crowd-Drop"])


# --- Customer Endpoints ---

@router.get("/customer/hub", response_model=CustomerLiveMarketResponse)
def customer_live_hub(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.get_customer_live_market(db, customer)


@router.post("/customer/demands", response_model=DemandResponse, status_code=status.HTTP_201_CREATED)
def create_demand(
    payload: DemandCreateRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.create_demand_request(db, customer, payload)


@router.post("/customer/demands/{demand_id}/cancel", response_model=DemandResponse)
def cancel_demand(
    demand_id: str,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.cancel_demand_request(db, customer, demand_id)


@router.post("/customer/demands/{demand_id}/bids/{bid_id}/accept", response_model=AcceptBidResponse)
def accept_bid(
    demand_id: str,
    bid_id: str,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.accept_merchant_bid(db, customer, demand_id, bid_id)


@router.post("/customer/crowd-drop/{campaign_id}/start", response_model=CrowdDropActionResponse, status_code=status.HTTP_201_CREATED)
def start_crowd_drop(
    campaign_id: str,
    payload: CrowdDropStartRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.start_crowd_drop_session(db, customer, campaign_id, payload.amount)


@router.post("/customer/crowd-drop/join", response_model=CrowdDropActionResponse)
def join_crowd_drop(
    payload: CrowdDropJoinRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return live_market_service.join_crowd_drop_session(db, customer, payload.join_code, payload.amount)


# --- Merchant Endpoints ---

@router.get("/merchant/hub", response_model=MerchantLiveMarketResponse)
def merchant_live_hub(
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return live_market_service.get_merchant_live_market(db, merchant)


@router.post("/merchant/demands/{demand_id}/bid", response_model=MerchantBidResponse, status_code=status.HTTP_201_CREATED)
def place_bid(
    demand_id: str,
    payload: MerchantBidCreateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return live_market_service.submit_merchant_bid(db, merchant, demand_id, payload)


@router.post("/merchant/crowd-drop", response_model=CrowdDropCampaignResponse, status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CrowdDropCampaignCreateRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return live_market_service.create_crowd_drop_campaign(db, merchant, payload)


@router.patch("/merchant/crowd-drop/{campaign_id}/toggle", response_model=CrowdDropCampaignResponse)
def toggle_campaign(
    campaign_id: str,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    _, merchant = merchant_ctx
    return live_market_service.toggle_crowd_drop_campaign(db, merchant, campaign_id)
