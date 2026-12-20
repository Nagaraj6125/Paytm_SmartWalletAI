"""Merchant offer management, rule-based recommendations, and simulated redemptions."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import List

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.engagement import Offer, Redemption
from app.models.user import CustomerProfile, MerchantProfile, User
from app.models.wallet import Transaction, Wallet
from app.schemas.engagement import (
    OfferCreateRequest,
    OfferResponse,
    OfferUpdateRequest,
    RecommendedOfferResponse,
    RedemptionResponse,
)
from app.services.audit_service import record_audit_log


def _offer_to_response(db: Session, off: Offer, merchant_name: str) -> OfferResponse:
    redemptions = db.scalars(select(Redemption).where(Redemption.offer_id == off.id)).all()
    return OfferResponse(
        id=off.id,
        merchant_id=off.merchant_id,
        merchant_name=merchant_name,
        title=off.title,
        description=off.description,
        category=off.category,
        discount_percentage=Decimal(off.discount_percentage),
        min_transaction_amount=Decimal(off.min_transaction_amount),
        expiry_date=off.expiry_date,
        is_active=off.is_active,
        redemption_count=len(redemptions),
        created_at=off.created_at,
    )


def create_merchant_offer(db: Session, merchant: MerchantProfile, payload: OfferCreateRequest) -> OfferResponse:
    if payload.expiry_date < date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Offer expiry date cannot be in the past.",
        )

    offer = Offer(
        merchant_id=merchant.id,
        title=payload.title.strip(),
        description=(payload.description or "").strip() or None,
        category=payload.category.strip(),
        discount_percentage=payload.discount_percentage,
        min_transaction_amount=payload.min_transaction_amount,
        expiry_date=payload.expiry_date,
        is_active=True,
    )
    db.add(offer)
    db.flush()
    record_audit_log(
        db,
        action="OFFER_CREATED",
        resource_type="offer",
        resource_id=offer.id,
        user_id=merchant.user_id,
        details={"title": offer.title, "category": offer.category},
    )
    db.commit()
    db.refresh(offer)
    return _offer_to_response(db, offer, merchant.business_name)


def update_merchant_offer(
    db: Session,
    merchant: MerchantProfile,
    offer_id: str,
    payload: OfferUpdateRequest,
) -> OfferResponse:
    offer = db.get(Offer, offer_id)
    if not offer or offer.merchant_id != merchant.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Offer not found.")

    if payload.title is not None:
        offer.title = payload.title.strip()
    if payload.description is not None:
        offer.description = payload.description.strip() or None
    if payload.category is not None:
        offer.category = payload.category.strip()
    if payload.discount_percentage is not None:
        offer.discount_percentage = payload.discount_percentage
    if payload.min_transaction_amount is not None:
        offer.min_transaction_amount = payload.min_transaction_amount
    if payload.expiry_date is not None:
        if payload.expiry_date < date.today():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Expiry date cannot be in the past.")
        offer.expiry_date = payload.expiry_date
    if payload.is_active is not None:
        offer.is_active = payload.is_active

    record_audit_log(
        db,
        action="OFFER_UPDATED",
        resource_type="offer",
        resource_id=offer.id,
        user_id=merchant.user_id,
    )
    db.commit()
    db.refresh(offer)
    return _offer_to_response(db, offer, merchant.business_name)


def list_merchant_offers(db: Session, merchant: MerchantProfile) -> List[OfferResponse]:
    offers = db.scalars(
        select(Offer).where(Offer.merchant_id == merchant.id).order_by(Offer.created_at.desc())
    ).all()
    return [_offer_to_response(db, off, merchant.business_name) for off in offers]


def recommend_offers_for_customer(db: Session, customer: User) -> List[RecommendedOfferResponse]:
    """Rule-based recommendation engine matching customer spend profile, category, min spend, and expiry."""
    today = date.today()
    active_offers = db.scalars(
        select(Offer).where(Offer.is_active.is_(True), Offer.expiry_date >= today)
    ).all()
    if not active_offers:
        return []

    profile = db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == customer.id))
    preferred_cat = (profile.preferred_category or "").strip() if profile else ""

    wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
    wallet_bal = float(wallet.balance) if wallet else 0.0

    txs = db.scalars(
        select(Transaction).where(
            Transaction.customer_id == customer.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        )
    ).all()

    total_spend = sum(float(t.amount) for t in txs)
    cat_spend: dict[str, float] = {}
    merchant_max_tx: dict[str, float] = {}
    for t in txs:
        amt = float(t.amount)
        cat_spend[t.category] = cat_spend.get(t.category, 0.0) + amt
        if t.merchant_id:
            merchant_max_tx[t.merchant_id] = max(merchant_max_tx.get(t.merchant_id, 0.0), amt)

    redeemed_ids = {
        r.offer_id
        for r in db.scalars(select(Redemption).where(Redemption.customer_id == customer.id)).all()
    }

    merchants_map = {
        m.id: m.business_name for m in db.scalars(select(MerchantProfile)).all()
    }

    scored: List[RecommendedOfferResponse] = []
    for off in active_offers:
        m_name = merchants_map.get(off.merchant_id, "Merchant")
        min_amt = float(off.min_transaction_amount)
        disc = float(off.discount_percentage)
        cat = off.category

        cat_share = (cat_spend.get(cat, 0.0) / total_spend) if total_spend > 0 else 0.0
        affinity_pts = min(45.0, cat_share * 100.0 * 0.9)
        pref_pts = 18.0 if preferred_cat and cat.lower() == preferred_cat.lower() else 0.0
        qualifying_paid = merchant_max_tx.get(off.merchant_id, 0.0) >= min_amt
        eligible_now = (min_amt == 0.0) or qualifying_paid
        elig_pts = 22.0 if eligible_now else (10.0 if wallet_bal >= min_amt else 3.0)
        disc_pts = min(15.0, disc * 0.6)
        already_redeemed = off.id in redeemed_ids
        penalty = -25.0 if already_redeemed else 0.0

        score = round(max(0.0, min(100.0, affinity_pts + pref_pts + elig_pts + disc_pts + penalty)), 1)

        reasons = []
        if cat_share >= 0.2:
            reasons.append(f"{cat} is {cat_share * 100:.0f}% of your spending")
        elif pref_pts > 0:
            reasons.append(f"matches your preferred {cat} category")
        else:
            reasons.append(f"offers {disc:.0f}% savings in {cat}")

        if min_amt == 0:
            reasons.append("no minimum purchase required")
        elif qualifying_paid:
            reasons.append(f"unlocked by your qualifying ₹{min_amt:,.0f}+ payment at {m_name}")
        else:
            reasons.append(f"pay ₹{min_amt:,.0f}+ at {m_name} to unlock redemption")

        base_resp = _offer_to_response(db, off, m_name)
        scored.append(
            RecommendedOfferResponse(
                **base_resp.model_dump(),
                relevance_score=score,
                eligible_now=eligible_now,
                already_redeemed=already_redeemed,
                why_recommended="Recommended because " + "; ".join(reasons) + ".",
            )
        )

    scored.sort(key=lambda o: (o.already_redeemed, -o.relevance_score, -float(o.discount_percentage)))
    return scored


def redeem_customer_offer(db: Session, customer: User, offer_id: str) -> RedemptionResponse:
    """Validate active status, expiry, min purchase rule, and duplicate prevention, then record redemption."""
    offer = db.get(Offer, offer_id)
    if not offer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Offer not found.")

    if not offer.is_active:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This offer is no longer active.")

    if offer.expiry_date < date.today():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This offer has expired.")

    existing = db.scalar(
        select(Redemption).where(
            Redemption.offer_id == offer.id,
            Redemption.customer_id == customer.id,
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already redeemed this offer.",
        )

    qualifying_tx = None
    min_amt = Decimal(offer.min_transaction_amount)
    if min_amt > Decimal("0.00"):
        qualifying_tx = db.scalar(
            select(Transaction).where(
                Transaction.customer_id == customer.id,
                Transaction.merchant_id == offer.merchant_id,
                Transaction.transaction_type == "MERCHANT_PAYMENT",
                Transaction.status == "COMPLETED",
                Transaction.amount >= min_amt,
            )
        )
        if not qualifying_tx:
            merchant = db.get(MerchantProfile, offer.merchant_id)
            m_name = merchant.business_name if merchant else "this merchant"
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Complete a simulated payment of at least ₹{min_amt:,.2f} at {m_name} to redeem this offer.",
            )

    redemption = Redemption(
        offer_id=offer.id,
        customer_id=customer.id,
        transaction_id=qualifying_tx.id if qualifying_tx else None,
        status="REDEEMED",
    )
    db.add(redemption)
    db.flush()

    record_audit_log(
        db,
        action="OFFER_REDEEMED",
        resource_type="redemption",
        resource_id=redemption.id,
        user_id=customer.id,
        details={"offer_id": offer.id},
    )
    db.commit()
    db.refresh(redemption)

    merchant = db.get(MerchantProfile, offer.merchant_id)
    return RedemptionResponse(
        id=redemption.id,
        offer_id=offer.id,
        offer_title=offer.title,
        merchant_name=merchant.business_name if merchant else "Merchant",
        discount_percentage=Decimal(offer.discount_percentage),
        customer_id=customer.id,
        status=redemption.status,
        redeemed_at=redemption.redeemed_at,
    )


def list_customer_redemptions(db: Session, customer: User) -> List[RedemptionResponse]:
    rows = db.scalars(
        select(Redemption)
        .where(Redemption.customer_id == customer.id)
        .order_by(Redemption.redeemed_at.desc())
    ).all()
    out: List[RedemptionResponse] = []
    for r in rows:
        off = db.get(Offer, r.offer_id)
        m = db.get(MerchantProfile, off.merchant_id) if off else None
        out.append(
            RedemptionResponse(
                id=r.id,
                offer_id=r.offer_id,
                offer_title=off.title if off else "Offer",
                merchant_name=m.business_name if m else "Merchant",
                discount_percentage=Decimal(off.discount_percentage) if off else Decimal("0.00"),
                customer_id=r.customer_id,
                status=r.status,
                redeemed_at=r.redeemed_at,
            )
        )
    return out
