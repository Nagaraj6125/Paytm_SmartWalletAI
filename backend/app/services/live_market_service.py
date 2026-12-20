"""Business logic for Flip-the-Menu Reverse Auctions & Crowd-Drop Pricing."""

from __future__ import annotations

import secrets
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.session import sqlite_write_lock
from app.models.live_market import (
    CrowdDropCampaign,
    CrowdDropParticipant,
    CrowdDropSession,
    DemandRequest,
    MerchantBid,
)
from app.models.user import MerchantProfile, User
from app.models.wallet import Transaction, Wallet, WalletLedger
from app.schemas.live_market import (
    AcceptBidResponse,
    CrowdDropActionResponse,
    CrowdDropCampaignCreateRequest,
    CrowdDropCampaignResponse,
    CrowdDropParticipantView,
    CrowdDropSessionResponse,
    CustomerLiveMarketResponse,
    DemandCreateRequest,
    DemandPoolBucket,
    DemandResponse,
    MerchantAuctionBoardResponse,
    MerchantBidCreateRequest,
    MerchantBidResponse,
    MerchantLiveMarketResponse,
)
from app.services.audit_service import record_audit_log
from app.services.growth_service import _credit_cashback_atomic

TWO_PLACES = Decimal("0.01")


def _q(val: Decimal | float | int) -> Decimal:
    return Decimal(str(val)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _gen_code(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(2).upper()}{secrets.token_hex(1).upper()}"


def _lock_wallet(db: Session, user_id: str) -> Wallet:
    stmt = select(Wallet).where(Wallet.user_id == user_id)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    wallet = db.scalar(stmt)
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer wallet not found.")
    return wallet


def _debit_payment(
    db: Session,
    customer: User,
    merchant: MerchantProfile,
    amount: Decimal,
    category: str,
    description: str,
    idem_key: str,
    ref_prefix: str = "PAY",
) -> Tuple[Transaction, Decimal]:
    amt = _q(amount)
    wallet = _lock_wallet(db, customer.id)
    opening = _q(wallet.balance)
    if opening < amt:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient Demo Wallet balance (Available: ₹{opening:,.2f}, Required: ₹{amt:,.2f}).",
        )
    closing = _q(opening - amt)
    wallet.balance = closing

    tx = Transaction(
        reference_code=f"{ref_prefix}-{secrets.token_hex(5).upper()}",
        customer_id=customer.id,
        merchant_id=merchant.id,
        transaction_type="MERCHANT_PAYMENT",
        category=category,
        amount=amt,
        status="COMPLETED",
        description=description,
        idempotency_key=idem_key,
    )
    db.add(tx)
    db.flush()

    ledger = WalletLedger(
        wallet_id=wallet.id,
        transaction_id=tx.id,
        entry_type="DEBIT",
        amount=amt,
        opening_balance=opening,
        closing_balance=closing,
        description=description,
        idempotency_key=f"LED-{idem_key}",
    )
    db.add(ledger)
    return tx, closing


# ==============================================================================
# FEATURE A: Flip-the-Menu Reverse Auction
# ==============================================================================

def _bid_to_response(db: Session, bid: MerchantBid) -> MerchantBidResponse:
    m = db.get(MerchantProfile, bid.merchant_id)
    orig = _q(bid.original_price) if bid.original_price is not None else None
    price = _q(bid.bid_price)
    savings = _q(orig - price) if orig and orig > price else Decimal("0.00")
    return MerchantBidResponse(
        id=bid.id,
        demand_id=bid.demand_id,
        merchant_id=bid.merchant_id,
        merchant_name=m.business_name if m else "Local Merchant",
        merchant_category=m.business_category if m else "Food",
        offer_title=bid.offer_title,
        bid_price=price,
        original_price=orig,
        savings_amount=savings,
        slots_available=bid.slots_available,
        pickup_minutes=bid.pickup_minutes,
        status=bid.status,
        created_at=bid.created_at,
    )


def _demand_to_response(db: Session, d: DemandRequest) -> DemandResponse:
    bids = db.scalars(
        select(MerchantBid)
        .where(MerchantBid.demand_id == d.id)
        .order_by(MerchantBid.bid_price.asc(), MerchantBid.created_at.desc())
    ).all()
    st = d.status
    if st == "OPEN" and _as_utc(d.expires_at) < _utcnow():
        st = "EXPIRED"
    bid_res = [_bid_to_response(db, b) for b in bids]
    return DemandResponse(
        id=d.id,
        customer_id=d.customer_id,
        category=d.category,
        budget_amount=_q(d.budget_amount),
        craving_note=d.craving_note,
        radius_km=d.radius_km,
        status=st,
        accepted_bid_id=d.accepted_bid_id,
        expires_at=d.expires_at,
        created_at=d.created_at,
        bids=bid_res,
        bid_count=len(bid_res),
    )


def create_demand_request(
    db: Session,
    customer: User,
    payload: DemandCreateRequest,
) -> DemandResponse:
    d = DemandRequest(
        customer_id=customer.id,
        category=payload.category.strip(),
        budget_amount=_q(payload.budget_amount),
        craving_note=payload.craving_note.strip(),
        radius_km=payload.radius_km,
        status="OPEN",
        expires_at=_utcnow() + timedelta(minutes=payload.duration_minutes),
    )
    db.add(d)
    db.flush()
    record_audit_log(
        db,
        action="DEMAND_AUCTION_CREATED",
        resource_type="demand_request",
        resource_id=d.id,
        user_id=customer.id,
        details={"budget": str(d.budget_amount), "category": d.category},
    )
    db.commit()
    db.refresh(d)
    return _demand_to_response(db, d)


def cancel_demand_request(db: Session, customer: User, demand_id: str) -> DemandResponse:
    d = db.get(DemandRequest, demand_id)
    if not d or d.customer_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demand request not found.")
    if d.status != "OPEN":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only open requests can be cancelled.")
    d.status = "CANCELLED"
    db.commit()
    db.refresh(d)
    return _demand_to_response(db, d)


def submit_merchant_bid(
    db: Session,
    merchant: MerchantProfile,
    demand_id: str,
    payload: MerchantBidCreateRequest,
) -> MerchantBidResponse:
    d = db.get(DemandRequest, demand_id)
    if not d or d.status != "OPEN" or _as_utc(d.expires_at) < _utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This buyer request is no longer open for bids.",
        )
    bid_price = _q(payload.bid_price)
    if bid_price > _q(d.budget_amount):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Your bid (₹{bid_price:,.0f}) must be within the buyer's budget (₹{_q(d.budget_amount):,.0f}).",
        )

    bid = MerchantBid(
        demand_id=d.id,
        merchant_id=merchant.id,
        offer_title=payload.offer_title.strip(),
        bid_price=bid_price,
        original_price=_q(payload.original_price) if payload.original_price else None,
        slots_available=payload.slots_available,
        pickup_minutes=payload.pickup_minutes,
        status="ACTIVE",
    )
    db.add(bid)
    db.flush()
    record_audit_log(
        db,
        action="MERCHANT_BID_SUBMITTED",
        resource_type="merchant_bid",
        resource_id=bid.id,
        user_id=merchant.user_id,
        details={"demand_id": d.id, "bid_price": str(bid_price)},
    )
    db.commit()
    db.refresh(bid)
    return _bid_to_response(db, bid)


def accept_merchant_bid(
    db: Session,
    customer: User,
    demand_id: str,
    bid_id: str,
) -> AcceptBidResponse:
    with sqlite_write_lock:
        d = db.get(DemandRequest, demand_id)
        if not d or d.customer_id != customer.id:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Demand request not found.")
        if d.status != "OPEN" or _as_utc(d.expires_at) < _utcnow():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Demand request is closed.")

        bid = db.get(MerchantBid, bid_id)
        if not bid or bid.demand_id != d.id or bid.status != "ACTIVE":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bid is no longer available.")

        merchant = db.get(MerchantProfile, bid.merchant_id)
        if not merchant:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Merchant not found.")

        price = _q(bid.bid_price)
        tx, closing = _debit_payment(
            db,
            customer,
            merchant,
            price,
            d.category,
            f"Reverse Auction deal: {bid.offer_title} at {merchant.business_name}",
            f"AUC-{d.id}-{bid.id}",
            ref_prefix="AUC",
        )
        d.status = "ACCEPTED"
        d.accepted_bid_id = bid.id
        d.accepted_transaction_id = tx.id
        bid.status = "ACCEPTED"
        if bid.slots_available > 0:
            bid.slots_available -= 1

        # Mark sibling bids as outbid
        siblings = db.scalars(
            select(MerchantBid).where(MerchantBid.demand_id == d.id, MerchantBid.id != bid.id)
        ).all()
        for sib in siblings:
            sib.status = "OUTBID"

        record_audit_log(
            db,
            action="DEMAND_BID_ACCEPTED",
            resource_type="demand_request",
            resource_id=d.id,
            user_id=customer.id,
            details={"bid_id": bid.id, "merchant_id": merchant.id, "amount": str(price)},
        )
        db.commit()

        return AcceptBidResponse(
            demand_id=d.id,
            bid_id=bid.id,
            merchant_name=merchant.business_name,
            offer_title=bid.offer_title,
            amount_paid=price,
            closing_balance=closing,
            reference_code=tx.reference_code,
            message=f"Bid accepted! Paid ₹{price:,.0f} to {merchant.business_name} for {bid.offer_title}.",
        )


def get_merchant_auction_board(db: Session, merchant: MerchantProfile) -> MerchantAuctionBoardResponse:
    now = _utcnow()
    open_rows = db.scalars(
        select(DemandRequest)
        .where(DemandRequest.status == "OPEN", DemandRequest.expires_at >= now)
        .order_by(DemandRequest.created_at.desc())
    ).all()
    open_res = [_demand_to_response(db, d) for d in open_rows]

    # Anonymized pooled demand summary (privacy-safe: no customer names!)
    grouped: Dict[str, List[Decimal]] = defaultdict(list)
    for d in open_rows:
        grouped[d.category].append(_q(d.budget_amount))
    pools = [
        DemandPoolBucket(
            category=cat,
            min_budget=min(vals),
            max_budget=max(vals),
            active_buyers=len(vals),
        )
        for cat, vals in grouped.items()
    ]

    my_bids = db.scalars(select(MerchantBid).where(MerchantBid.merchant_id == merchant.id)).all()
    accepted = sum(1 for b in my_bids if b.status == "ACCEPTED")

    return MerchantAuctionBoardResponse(
        open_demands=open_res,
        demand_pools=pools,
        my_bids_count=len(my_bids),
        my_accepted_bids=accepted,
    )


# ==============================================================================
# FEATURE B: Crowd-Drop Pricing (Live Group Cashback Ladder + Soundbox)
# ==============================================================================

def _compute_crowd_level(
    campaign: CrowdDropCampaign, count: int
) -> Tuple[int, Decimal, Optional[int], Optional[Decimal]]:
    """Returns (current_level, cashback_each, next_target_count, next_cashback)."""
    if count >= campaign.tier3_count:
        return 3, _q(campaign.tier3_cashback), None, None
    if count >= campaign.tier2_count:
        return 2, _q(campaign.tier2_cashback), campaign.tier3_count, _q(campaign.tier3_cashback)
    if count >= campaign.tier1_count:
        return 1, _q(campaign.tier1_cashback), campaign.tier2_count, _q(campaign.tier2_cashback)
    return 0, Decimal("0.00"), campaign.tier1_count, _q(campaign.tier1_cashback)


def _campaign_to_response(db: Session, c: CrowdDropCampaign) -> CrowdDropCampaignResponse:
    m = db.get(MerchantProfile, c.merchant_id)
    sessions = db.scalars(select(CrowdDropSession).where(CrowdDropSession.campaign_id == c.id)).all()
    now = _utcnow()
    live_cnt = sum(1 for s in sessions if s.status in ("LIVE", "MAXED") and _as_utc(s.expires_at) >= now)
    total_part = sum(s.participant_count for s in sessions)
    return CrowdDropCampaignResponse(
        id=c.id,
        merchant_id=c.merchant_id,
        merchant_name=m.business_name if m else "Local Merchant",
        title=c.title,
        category=c.category,
        min_spend_amount=_q(c.min_spend_amount),
        window_minutes=c.window_minutes,
        tier1_count=c.tier1_count,
        tier1_cashback=_q(c.tier1_cashback),
        tier2_count=c.tier2_count,
        tier2_cashback=_q(c.tier2_cashback),
        tier3_count=c.tier3_count,
        tier3_cashback=_q(c.tier3_cashback),
        is_active=c.is_active,
        live_sessions_count=live_cnt,
        total_participants=total_part,
        created_at=c.created_at,
    )


def _session_to_response(
    db: Session,
    s: CrowdDropSession,
    viewer_user_id: Optional[str] = None,
    leveled_up: bool = False,
) -> CrowdDropSessionResponse:
    c = db.get(CrowdDropCampaign, s.campaign_id)
    m = db.get(MerchantProfile, s.merchant_id)
    participants = db.scalars(
        select(CrowdDropParticipant)
        .where(CrowdDropParticipant.session_id == s.id)
        .order_by(CrowdDropParticipant.joined_at.asc())
    ).all()

    p_views: List[CrowdDropParticipantView] = []
    already_joined = False
    for p in participants:
        if viewer_user_id and p.customer_id == viewer_user_id:
            already_joined = True
        u = db.get(User, p.customer_id)
        first = (u.full_name.split()[0] if u and u.full_name else "Friend")
        p_views.append(
            CrowdDropParticipantView(
                first_name=first,
                amount_paid=_q(p.amount_paid),
                cashback_credited=_q(p.cashback_credited),
                joined_at=p.joined_at,
            )
        )

    lvl, cb_each, next_t, next_cb = (
        _compute_crowd_level(c, s.participant_count)
        if c
        else (0, Decimal("0.00"), None, None)
    )
    st = s.status
    if st == "LIVE" and _as_utc(s.expires_at) < _utcnow():
        st = "EXPIRED"

    return CrowdDropSessionResponse(
        id=s.id,
        campaign_id=s.campaign_id,
        campaign_title=c.title if c else "Crowd Drop",
        merchant_id=s.merchant_id,
        merchant_name=m.business_name if m else "Local Merchant",
        category=c.category if c else "Food",
        min_spend_amount=_q(c.min_spend_amount) if c else Decimal("0.00"),
        join_code=s.join_code,
        current_level=lvl,
        participant_count=s.participant_count,
        current_cashback_each=cb_each,
        next_tier_target=next_t,
        next_tier_cashback=next_cb,
        buyers_needed_for_next=max(0, (next_t - s.participant_count)) if next_t else 0,
        tier1_count=c.tier1_count if c else 2,
        tier1_cashback=_q(c.tier1_cashback) if c else Decimal("15.00"),
        tier2_count=c.tier2_count if c else 3,
        tier2_cashback=_q(c.tier2_cashback) if c else Decimal("25.00"),
        tier3_count=c.tier3_count if c else 5,
        tier3_cashback=_q(c.tier3_cashback) if c else Decimal("40.00"),
        status=st,
        already_joined=already_joined,
        leveled_up=leveled_up,
        soundbox_message=s.last_soundbox_message,
        expires_at=s.expires_at,
        created_at=s.created_at,
        participants=p_views,
    )


def create_crowd_drop_campaign(
    db: Session,
    merchant: MerchantProfile,
    payload: CrowdDropCampaignCreateRequest,
) -> CrowdDropCampaignResponse:
    if not (payload.tier1_count < payload.tier2_count < payload.tier3_count):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tier buyer counts must strictly increase (e.g. 2 < 3 < 5).",
        )
    if not (payload.tier1_cashback < payload.tier2_cashback < payload.tier3_cashback):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tier cashback amounts must strictly increase (e.g. ₹15 < ₹25 < ₹40).",
        )

    camp = CrowdDropCampaign(
        merchant_id=merchant.id,
        title=payload.title.strip(),
        category=(payload.category or merchant.business_category).strip(),
        min_spend_amount=_q(payload.min_spend_amount),
        window_minutes=payload.window_minutes,
        tier1_count=payload.tier1_count,
        tier1_cashback=_q(payload.tier1_cashback),
        tier2_count=payload.tier2_count,
        tier2_cashback=_q(payload.tier2_cashback),
        tier3_count=payload.tier3_count,
        tier3_cashback=_q(payload.tier3_cashback),
        is_active=True,
    )
    db.add(camp)
    db.commit()
    db.refresh(camp)
    return _campaign_to_response(db, camp)


def toggle_crowd_drop_campaign(
    db: Session,
    merchant: MerchantProfile,
    campaign_id: str,
) -> CrowdDropCampaignResponse:
    camp = db.get(CrowdDropCampaign, campaign_id)
    if not camp or camp.merchant_id != merchant.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign not found.")
    camp.is_active = not camp.is_active
    db.commit()
    db.refresh(camp)
    return _campaign_to_response(db, camp)


def start_crowd_drop_session(
    db: Session,
    customer: User,
    campaign_id: str,
    amount: Decimal,
) -> CrowdDropActionResponse:
    with sqlite_write_lock:
        camp = db.get(CrowdDropCampaign, campaign_id)
        if not camp or not camp.is_active:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Crowd-Drop campaign not active.")
        merchant = db.get(MerchantProfile, camp.merchant_id)
        if not merchant:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Merchant not found.")
        amt = _q(amount)
        if amt < _q(camp.min_spend_amount):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum payment of ₹{_q(camp.min_spend_amount):,.0f} required to start this Crowd-Drop.",
            )

        join_code = _gen_code("CROWD")
        while db.scalar(select(CrowdDropSession).where(CrowdDropSession.join_code == join_code)):
            join_code = _gen_code("CROWD")

        tx, closing = _debit_payment(
            db,
            customer,
            merchant,
            amt,
            camp.category,
            f"Crowd-Drop started at {merchant.business_name} ({join_code})",
            f"CD-START-{join_code}",
            ref_prefix="CRD",
        )

        sound_msg = (
            f"Crowd-Drop started at {merchant.business_name}! Share code {join_code}. "
            f"Bring {camp.tier1_count - 1} more friend in {camp.window_minutes} minutes so everyone gets ₹{camp.tier1_cashback:.0f} cashback!"
        )
        session = CrowdDropSession(
            campaign_id=camp.id,
            merchant_id=merchant.id,
            join_code=join_code,
            host_customer_id=customer.id,
            current_level=0,
            participant_count=1,
            status="LIVE",
            last_soundbox_message=sound_msg,
            expires_at=_utcnow() + timedelta(minutes=camp.window_minutes),
        )
        db.add(session)
        db.flush()

        db.add(
            CrowdDropParticipant(
                session_id=session.id,
                customer_id=customer.id,
                transaction_id=tx.id,
                amount_paid=amt,
                cashback_credited=Decimal("0.00"),
            )
        )
        db.commit()
        db.refresh(session)

        return CrowdDropActionResponse(
            session=_session_to_response(db, session, customer.id, leveled_up=False),
            transaction_reference=tx.reference_code,
            closing_balance=closing,
            cashback_credited_now=Decimal("0.00"),
            all_participants_rewarded=0,
            leveled_up=False,
            soundbox_message=sound_msg,
            message=f"Crowd-Drop LIVE! Share code {join_code} with friends right now!",
        )


def join_crowd_drop_session(
    db: Session,
    customer: User,
    raw_join_code: str,
    amount: Decimal,
) -> CrowdDropActionResponse:
    code = raw_join_code.strip().upper()
    with sqlite_write_lock:
        session = db.scalar(select(CrowdDropSession).where(CrowdDropSession.join_code == code))
        if not session:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Crowd-Drop code '{code}' not found.")
        if _as_utc(session.expires_at) < _utcnow():
            session.status = "EXPIRED"
            db.commit()
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This Crowd-Drop timer has expired!")

        existing = db.scalar(
            select(CrowdDropParticipant).where(
                CrowdDropParticipant.session_id == session.id,
                CrowdDropParticipant.customer_id == customer.id,
            )
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="You already joined this Crowd-Drop session! Share the code with another friend.",
            )

        camp = db.get(CrowdDropCampaign, session.campaign_id)
        merchant = db.get(MerchantProfile, session.merchant_id)
        if not camp or not merchant:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Campaign unavailable.")

        amt = _q(amount)
        if amt < _q(camp.min_spend_amount):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum payment of ₹{_q(camp.min_spend_amount):,.0f} required to join this Crowd-Drop.",
            )

        tx, closing = _debit_payment(
            db,
            customer,
            merchant,
            amt,
            camp.category,
            f"Crowd-Drop joined at {merchant.business_name} ({code})",
            f"CD-JOIN-{session.id}-{customer.id}",
            ref_prefix="CRD",
        )

        new_participant = CrowdDropParticipant(
            session_id=session.id,
            customer_id=customer.id,
            transaction_id=tx.id,
            amount_paid=amt,
            cashback_credited=Decimal("0.00"),
        )
        db.add(new_participant)
        db.flush()

        old_level = session.current_level
        session.participant_count += 1
        new_level, target_cb, next_t, _next_cb = _compute_crowd_level(camp, session.participant_count)
        session.current_level = new_level
        if new_level == 3:
            session.status = "MAXED"

        leveled_up = new_level > old_level
        rewarded_count = 0
        my_cb_now = Decimal("0.00")

        # Retroactively top up EVERY participant in the session to target_cb!
        if target_cb > Decimal("0.00"):
            all_parts = db.scalars(
                select(CrowdDropParticipant).where(CrowdDropParticipant.session_id == session.id)
            ).all()
            for p in all_parts:
                already = _q(p.cashback_credited)
                delta = _q(target_cb - already)
                if delta > Decimal("0.00"):
                    _credit_cashback_atomic(
                        db,
                        p.customer_id,
                        delta,
                        f"Crowd-Drop Level {new_level} cashback at {merchant.business_name} ({code})",
                        f"CD-CB-{session.id}-{p.customer_id}-L{new_level}",
                        ref_prefix="CWD",
                    )
                    p.cashback_credited = target_cb
                    rewarded_count += 1
                    if p.customer_id == customer.id:
                        my_cb_now = delta

        if leveled_up:
            sound_msg = (
                f"Paytm Crowd Deal Level {new_level} unlocked at {merchant.business_name}! "
                f"₹{target_cb:,.0f} cashback credited to all {session.participant_count} Paytm wallets!"
            )
        elif target_cb > Decimal("0.00"):
            sound_msg = (
                f"Friend joined {merchant.business_name} Crowd Deal! "
                f"₹{target_cb:,.0f} cashback credited to your wallet. {session.participant_count} people in!"
            )
        else:
            sound_msg = (
                f"You joined {code}! {max(0, (next_t or 0) - session.participant_count)} more friend(s) needed "
                f"to unlock cashback for everyone!"
            )

        session.last_soundbox_message = sound_msg
        db.commit()

        # Refresh caller wallet closing balance after cashback credit
        wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
        final_bal = _q(wallet.balance) if wallet else closing
        db.refresh(session)

        return CrowdDropActionResponse(
            session=_session_to_response(db, session, customer.id, leveled_up=leveled_up),
            transaction_reference=tx.reference_code,
            closing_balance=final_bal,
            cashback_credited_now=my_cb_now,
            all_participants_rewarded=rewarded_count,
            leveled_up=leveled_up,
            soundbox_message=sound_msg,
            message=(
                f"Level {new_level} unlocked! ₹{target_cb:,.0f} cashback credited to all {session.participant_count} friends!"
                if leveled_up
                else f"Joined {code}! {session.participant_count} friends in."
            ),
        )


# ==============================================================================
# COMBINED HUBS
# ==============================================================================

def get_customer_live_market(db: Session, customer: User) -> CustomerLiveMarketResponse:
    now = _utcnow()
    my_demands = db.scalars(
        select(DemandRequest)
        .where(DemandRequest.customer_id == customer.id)
        .order_by(DemandRequest.created_at.desc())
    ).all()
    campaigns = db.scalars(
        select(CrowdDropCampaign)
        .where(CrowdDropCampaign.is_active.is_(True))
        .order_by(CrowdDropCampaign.created_at.desc())
    ).all()
    live_sessions = db.scalars(
        select(CrowdDropSession)
        .where(CrowdDropSession.expires_at >= now)
        .order_by(CrowdDropSession.created_at.desc())
    ).all()
    return CustomerLiveMarketResponse(
        my_demands=[_demand_to_response(db, d) for d in my_demands],
        active_campaigns=[_campaign_to_response(db, c) for c in campaigns],
        live_sessions=[_session_to_response(db, s, customer.id) for s in live_sessions[:12]],
    )


def get_merchant_live_market(db: Session, merchant: MerchantProfile) -> MerchantLiveMarketResponse:
    now = _utcnow()
    campaigns = db.scalars(
        select(CrowdDropCampaign)
        .where(CrowdDropCampaign.merchant_id == merchant.id)
        .order_by(CrowdDropCampaign.created_at.desc())
    ).all()
    sessions = db.scalars(
        select(CrowdDropSession)
        .where(CrowdDropSession.merchant_id == merchant.id, CrowdDropSession.expires_at >= now)
        .order_by(CrowdDropSession.created_at.desc())
    ).all()
    return MerchantLiveMarketResponse(
        auction_board=get_merchant_auction_board(db, merchant),
        campaigns=[_campaign_to_response(db, c) for c in campaigns],
        active_sessions=[_session_to_response(db, s) for s in sessions],
    )
