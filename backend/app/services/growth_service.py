"""Core business logic for SmartWallet AI's 5 Unique Growth & Intelligence Features:
1. Pass the Treat — Post-payment viral referral coupons & mutual cashback credits
2. Neighborhood Combo — Cross-merchant cooperative timed reward passes
3. Dead-Hour Filler — Capped slow-hour flash offers with Paytm Soundbox chime text
4. Safe-to-Spend Today — Daily allowance & payday runway predictor
5. Silent Drain Watchdog — Upcoming renewal alerts & silent price-hike detection
"""

from __future__ import annotations

import calendar
import secrets
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.engagement import Budget, Offer
from app.models.growth import (
    ComboPass,
    FlashOffer,
    FlashOfferClaim,
    MerchantGrowthSettings,
    NeighborhoodCombo,
    RecurringBill,
    ReferralCoupon,
)
from app.models.user import CustomerProfile, MerchantProfile, User
from app.models.wallet import Transaction, Wallet, WalletLedger
from app.schemas.growth import (
    ComboPassResponse,
    CustomerGrowthHubResponse,
    FlashClaimResponse,
    FlashOfferCreateRequest,
    FlashOfferResponse,
    InterceptAlternative,
    MerchantGrowthHubResponse,
    MerchantGrowthSettingsRequest,
    MerchantGrowthSettingsResponse,
    NeighborhoodComboCreateRequest,
    NeighborhoodComboResponse,
    PrePinInterceptResponse,
    RecurringBillCreateRequest,
    RecurringBillResponse,
    RecurringBillUpdateRequest,
    ReferralCouponResponse,
    SafeToSpendResponse,
    UnlockedRewardsSummary,
    WatchdogAlert,
    WatchdogSummaryResponse,
)
from app.services.audit_service import record_audit_log

TWO_PLACES = Decimal("0.01")


def _q(val: Decimal | float | int) -> Decimal:
    return Decimal(str(val)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _gen_code(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(2).upper()}{secrets.token_hex(1).upper()}"


def _format_hour(h: int) -> str:
    suffix = "AM" if h < 12 else "PM"
    display = h % 12
    if display == 0:
        display = 12
    return f"{display} {suffix}"


def _credit_cashback_atomic(
    db: Session,
    user_id: str,
    amount: Decimal,
    description: str,
    idempotency_key: str,
    ref_prefix: str = "CBK",
) -> None:
    """Credit a simulated cashback/reward directly to a customer's wallet + append-only ledger."""
    amt = _q(amount)
    if amt <= Decimal("0.00"):
        return
    wallet = db.scalar(select(Wallet).where(Wallet.user_id == user_id))
    if not wallet:
        return

    opening = _q(wallet.balance)
    closing = _q(opening + amt)
    wallet.balance = closing

    tx = Transaction(
        reference_code=f"{ref_prefix}-{secrets.token_hex(5).upper()}",
        customer_id=user_id,
        merchant_id=None,
        transaction_type="TOPUP",
        category="Cashback & Rewards",
        amount=amt,
        status="COMPLETED",
        description=description,
        idempotency_key=idempotency_key,
    )
    db.add(tx)
    db.flush()

    ledger = WalletLedger(
        wallet_id=wallet.id,
        transaction_id=tx.id,
        entry_type="CREDIT",
        amount=amt,
        opening_balance=opening,
        closing_balance=closing,
        description=description,
        idempotency_key=f"LED-{idempotency_key}",
    )
    db.add(ledger)


# ==============================================================================
# FEATURE 1: Pass the Treat (Merchant Settings + Referral Coupons)
# ==============================================================================

def _get_or_create_growth_settings(db: Session, merchant_id: str) -> MerchantGrowthSettings:
    gs = db.scalar(
        select(MerchantGrowthSettings).where(MerchantGrowthSettings.merchant_id == merchant_id)
    )
    if not gs:
        gs = MerchantGrowthSettings(
            merchant_id=merchant_id,
            referral_enabled=True,
            friend_discount_amount=Decimal("40.00"),
            referrer_reward_amount=Decimal("25.00"),
            min_qualifying_spend=Decimal("100.00"),
        )
        db.add(gs)
        db.flush()
    return gs


def _referral_to_response(db: Session, c: ReferralCoupon) -> ReferralCouponResponse:
    m = db.get(MerchantProfile, c.merchant_id)
    status_val = c.status
    if status_val == "ACTIVE" and _as_utc(c.expires_at) < _utcnow():
        status_val = "EXPIRED"
    return ReferralCouponResponse(
        id=c.id,
        code=c.code,
        merchant_id=c.merchant_id,
        merchant_name=m.business_name if m else "Local Merchant",
        merchant_category=m.business_category if m else "General",
        friend_discount_amount=_q(c.friend_discount_amount),
        referrer_reward_amount=_q(c.referrer_reward_amount),
        min_spend_amount=_q(c.min_spend_amount),
        status=status_val,
        referrer_reward_credited=c.referrer_reward_credited,
        claimed_at=c.claimed_at,
        expires_at=c.expires_at,
        created_at=c.created_at,
    )


def _combo_pass_to_response(db: Session, p: ComboPass) -> ComboPassResponse:
    trig = db.get(MerchantProfile, p.trigger_merchant_id) if p.trigger_merchant_id else None
    partner = db.get(MerchantProfile, p.partner_merchant_id)
    status_val = p.status
    if status_val == "ACTIVE" and _as_utc(p.expires_at) < _utcnow():
        status_val = "EXPIRED"
    return ComboPassResponse(
        id=p.id,
        pass_code=p.pass_code,
        title=p.title,
        trigger_merchant_name=trig.business_name if trig else "Partner Shop",
        partner_merchant_id=p.partner_merchant_id,
        partner_merchant_name=partner.business_name if partner else "Nearby Partner",
        partner_category=partner.business_category if partner else "Other",
        discount_amount=_q(p.discount_amount),
        min_partner_spend=_q(p.min_partner_spend),
        status=status_val,
        expires_at=p.expires_at,
        redeemed_at=p.redeemed_at,
        created_at=p.created_at,
    )


def _combo_to_response(db: Session, combo: NeighborhoodCombo) -> NeighborhoodComboResponse:
    trig = db.get(MerchantProfile, combo.trigger_merchant_id)
    partner = db.get(MerchantProfile, combo.partner_merchant_id)
    return NeighborhoodComboResponse(
        id=combo.id,
        trigger_merchant_id=combo.trigger_merchant_id,
        trigger_merchant_name=trig.business_name if trig else "Shop A",
        partner_merchant_id=combo.partner_merchant_id,
        partner_merchant_name=partner.business_name if partner else "Shop B",
        partner_category=partner.business_category if partner else "Other",
        title=combo.title,
        description=combo.description,
        discount_amount=_q(combo.discount_amount),
        min_partner_spend=_q(combo.min_partner_spend),
        valid_hours=combo.valid_hours,
        is_active=combo.is_active,
        swap_count=combo.swap_count,
        created_at=combo.created_at,
    )


def apply_reward_code_during_payment(
    db: Session,
    customer: User,
    merchant: Optional[MerchantProfile],
    tx: Transaction,
    raw_code: Optional[str],
) -> Tuple[Optional[str], Decimal]:
    """Apply a Pass the Treat referral code OR a Neighborhood Combo pass code during checkout.

    Returns (message, cashback_credited_to_payer).
    """
    code = (raw_code or "").strip().upper()
    if not code:
        return None, Decimal("0.00")
    if not merchant:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reward codes can only be applied when paying a registered merchant.",
        )

    now = _utcnow()

    # Check ReferralCoupon first
    ref = db.scalar(select(ReferralCoupon).where(ReferralCoupon.code == code))
    if ref:
        if ref.status != "ACTIVE" or _as_utc(ref.expires_at) < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This Pass the Treat coupon is expired or already used.",
            )
        if ref.source_customer_id == customer.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Share this coupon with a friend! You cannot redeem your own referral code.",
            )
        if ref.merchant_id != merchant.id:
            target = db.get(MerchantProfile, ref.merchant_id)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This coupon is valid at {target.business_name if target else 'another merchant'}.",
            )
        if _q(tx.amount) < _q(ref.min_spend_amount):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum spend of ₹{_q(ref.min_spend_amount):,.0f} required for this Treat code.",
            )

        friend_disc = _q(ref.friend_discount_amount)
        referrer_reward = _q(ref.referrer_reward_amount)
        ref.status = "CLAIMED"
        ref.claimed_by_customer_id = customer.id
        ref.claimed_transaction_id = tx.id
        ref.claimed_at = now
        ref.referrer_reward_credited = True

        # Credit instant discount cashback to friend (payer)
        _credit_cashback_atomic(
            db,
            customer.id,
            friend_disc,
            f"Pass the Treat discount at {merchant.business_name} ({ref.code})",
            f"REF-FRIEND-{ref.id}",
        )
        # Credit referral reward to original customer (referrer)
        if referrer_reward > Decimal("0.00"):
            _credit_cashback_atomic(
                db,
                ref.source_customer_id,
                referrer_reward,
                f"Referral reward: friend used {ref.code} at {merchant.business_name}",
                f"REF-OWNER-{ref.id}",
            )

        record_audit_log(
            db,
            action="REFERRAL_COUPON_CLAIMED",
            resource_type="referral_coupon",
            resource_id=ref.id,
            user_id=customer.id,
            details={"code": ref.code, "merchant_id": merchant.id},
        )
        return (
            f"Pass the Treat applied! ₹{friend_disc:,.0f} cashback credited to you, "
            f"and your friend earned ₹{referrer_reward:,.0f} reward!",
            friend_disc,
        )

    # Check ComboPass
    cpass = db.scalar(select(ComboPass).where(ComboPass.pass_code == code))
    if cpass:
        if cpass.customer_id != customer.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This Neighborhood Combo pass belongs to another customer.",
            )
        if cpass.status != "ACTIVE" or _as_utc(cpass.expires_at) < now:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This Neighborhood Combo pass has expired or was already redeemed.",
            )
        if cpass.partner_merchant_id != merchant.id:
            partner = db.get(MerchantProfile, cpass.partner_merchant_id)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This combo pass is valid at {partner.business_name if partner else 'its partner shop'}.",
            )
        if _q(tx.amount) < _q(cpass.min_partner_spend):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Minimum spend of ₹{_q(cpass.min_partner_spend):,.0f} required for this combo pass.",
            )

        disc = _q(cpass.discount_amount)
        cpass.status = "REDEEMED"
        cpass.redeemed_at = now
        if cpass.combo_id:
            combo = db.get(NeighborhoodCombo, cpass.combo_id)
            if combo:
                combo.swap_count += 1

        _credit_cashback_atomic(
            db,
            customer.id,
            disc,
            f"Neighborhood Combo cashback at {merchant.business_name} ({cpass.pass_code})",
            f"COMBO-REDEEM-{cpass.id}",
        )
        return (
            f"Neighborhood Combo redeemed! ₹{disc:,.0f} instant cashback credited to your wallet!",
            disc,
        )

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Reward code '{code}' was not found.",
    )


def mint_post_payment_rewards(
    db: Session,
    customer: User,
    merchant: MerchantProfile,
    tx: Transaction,
) -> Tuple[Optional[ReferralCouponResponse], Optional[ComboPassResponse]]:
    """Automatically unlock:
    1) A shareable 'Pass the Treat' viral coupon for the paying customer
    2) A timed 'Neighborhood Combo' pass to a non-competing local partner merchant
    """
    now = _utcnow()
    minted_ref: Optional[ReferralCouponResponse] = None
    minted_combo: Optional[ComboPassResponse] = None

    # 1. Pass the Treat Viral Coupon
    gs = _get_or_create_growth_settings(db, merchant.id)
    if gs.referral_enabled and _q(tx.amount) >= _q(gs.min_qualifying_spend):
        code = _gen_code("TREAT")
        while db.scalar(select(ReferralCoupon).where(ReferralCoupon.code == code)):
            code = _gen_code("TREAT")
        coupon = ReferralCoupon(
            code=code,
            merchant_id=merchant.id,
            source_customer_id=customer.id,
            source_transaction_id=tx.id,
            friend_discount_amount=_q(gs.friend_discount_amount),
            referrer_reward_amount=_q(gs.referrer_reward_amount),
            min_spend_amount=_q(gs.min_qualifying_spend),
            status="ACTIVE",
            expires_at=now + timedelta(days=14),
        )
        db.add(coupon)
        db.flush()
        minted_ref = _referral_to_response(db, coupon)

    # 2. Neighborhood Combo Pass (explicit merchant combo first, else auto-pair non-competing active shop)
    combo = db.scalar(
        select(NeighborhoodCombo).where(
            NeighborhoodCombo.trigger_merchant_id == merchant.id,
            NeighborhoodCombo.is_active.is_(True),
        )
    )
    if combo:
        partner = db.get(MerchantProfile, combo.partner_merchant_id)
        if partner:
            pcode = _gen_code("COMBO")
            while db.scalar(select(ComboPass).where(ComboPass.pass_code == pcode)):
                pcode = _gen_code("COMBO")
            cpass = ComboPass(
                combo_id=combo.id,
                customer_id=customer.id,
                source_transaction_id=tx.id,
                trigger_merchant_id=merchant.id,
                partner_merchant_id=partner.id,
                title=combo.title,
                pass_code=pcode,
                discount_amount=_q(combo.discount_amount),
                min_partner_spend=_q(combo.min_partner_spend),
                status="ACTIVE",
                expires_at=now + timedelta(hours=combo.valid_hours),
            )
            db.add(cpass)
            db.flush()
            minted_combo = _combo_pass_to_response(db, cpass)
    else:
        # Auto-discover a different active merchant for a seamless demo experience
        all_merchants = db.scalars(select(MerchantProfile)).all()
        candidates = [
            m
            for m in all_merchants
            if m.id != merchant.id and m.business_category.lower() != merchant.business_category.lower()
        ]
        if not candidates:
            candidates = [m for m in all_merchants if m.id != merchant.id]
        if candidates:
            partner = candidates[0]
            pcode = _gen_code("COMBO")
            while db.scalar(select(ComboPass).where(ComboPass.pass_code == pcode)):
                pcode = _gen_code("COMBO")
            cpass = ComboPass(
                combo_id=None,
                customer_id=customer.id,
                source_transaction_id=tx.id,
                trigger_merchant_id=merchant.id,
                partner_merchant_id=partner.id,
                title=f"₹30 Off at {partner.business_name} (Next Door Bonus)",
                pass_code=pcode,
                discount_amount=Decimal("30.00"),
                min_partner_spend=Decimal("100.00"),
                status="ACTIVE",
                expires_at=now + timedelta(hours=2),
            )
            db.add(cpass)
            db.flush()
            minted_combo = _combo_pass_to_response(db, cpass)

    return minted_ref, minted_combo


# ==============================================================================
# FEATURE 3: Dead-Hour Filler AI Flash Offers
# ==============================================================================

def _flash_to_response(
    db: Session,
    fo: FlashOffer,
    customer_id: Optional[str] = None,
    top_categories: Optional[set[str]] = None,
) -> FlashOfferResponse:
    m = db.get(MerchantProfile, fo.merchant_id)
    now_local_hr = datetime.now().hour
    if fo.start_hour <= fo.end_hour:
        in_window = fo.start_hour <= now_local_hr < fo.end_hour
    else:
        in_window = now_local_hr >= fo.start_hour or now_local_hr < fo.end_hour

    claim_code = None
    already_claimed = False
    if customer_id:
        claim = db.scalar(
            select(FlashOfferClaim).where(
                FlashOfferClaim.flash_offer_id == fo.id,
                FlashOfferClaim.customer_id == customer_id,
            )
        )
        if claim:
            already_claimed = True
            claim_code = claim.claim_code

    matches = bool(
        top_categories and fo.category.lower() in {c.lower() for c in top_categories}
    )

    return FlashOfferResponse(
        id=fo.id,
        merchant_id=fo.merchant_id,
        merchant_name=m.business_name if m else "Local Shop",
        title=fo.title,
        category=fo.category,
        discount_amount=_q(fo.discount_amount),
        min_spend_amount=_q(fo.min_spend_amount),
        start_hour=fo.start_hour,
        end_hour=fo.end_hour,
        window_label=f"{_format_hour(fo.start_hour)} – {_format_hour(fo.end_hour)}",
        max_claims=fo.max_claims,
        claimed_count=fo.claimed_count,
        remaining_slots=max(0, fo.max_claims - fo.claimed_count),
        target_segment=fo.target_segment,
        soundbox_message=fo.soundbox_message,
        is_active=fo.is_active and _as_utc(fo.expires_at) >= _utcnow(),
        already_claimed=already_claimed,
        claim_code=claim_code,
        in_active_window=in_window,
        matches_user_habit=matches,
        expires_at=fo.expires_at,
        created_at=fo.created_at,
    )


def create_flash_offer(
    db: Session,
    merchant: MerchantProfile,
    payload: FlashOfferCreateRequest,
) -> FlashOfferResponse:
    sound_msg = (payload.soundbox_message or "").strip() or (
        f"Paytm Flash Offer claimed at {merchant.business_name}! "
        f"Flat ₹{payload.discount_amount:.0f} off unlocked."
    )
    fo = FlashOffer(
        merchant_id=merchant.id,
        title=payload.title.strip(),
        category=(payload.category or merchant.business_category).strip(),
        discount_amount=_q(payload.discount_amount),
        min_spend_amount=_q(payload.min_spend_amount),
        start_hour=payload.start_hour,
        end_hour=payload.end_hour,
        max_claims=payload.max_claims,
        claimed_count=0,
        target_segment=payload.target_segment.strip() or "All Nearby Users",
        soundbox_message=sound_msg,
        is_active=True,
        expires_at=_utcnow() + timedelta(days=payload.valid_days),
    )
    db.add(fo)
    db.flush()
    record_audit_log(
        db,
        action="FLASH_OFFER_CREATED",
        resource_type="flash_offer",
        resource_id=fo.id,
        user_id=merchant.user_id,
    )
    db.commit()
    db.refresh(fo)
    return _flash_to_response(db, fo)


def toggle_flash_offer(db: Session, merchant: MerchantProfile, flash_id: str) -> FlashOfferResponse:
    fo = db.get(FlashOffer, flash_id)
    if not fo or fo.merchant_id != merchant.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Flash offer not found.")
    fo.is_active = not fo.is_active
    db.commit()
    db.refresh(fo)
    return _flash_to_response(db, fo)


def claim_flash_offer(db: Session, customer: User, flash_id: str) -> FlashClaimResponse:
    fo = db.get(FlashOffer, flash_id)
    if not fo or not fo.is_active or _as_utc(fo.expires_at) < _utcnow():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Flash offer is no longer active.")

    existing = db.scalar(
        select(FlashOfferClaim).where(
            FlashOfferClaim.flash_offer_id == fo.id,
            FlashOfferClaim.customer_id == customer.id,
        )
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You already claimed this flash offer.")

    if fo.claimed_count >= fo.max_claims:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="All flash offer spots are sold out!")

    claim_code = _gen_code("FLASH")
    claim = FlashOfferClaim(
        flash_offer_id=fo.id,
        customer_id=customer.id,
        claim_code=claim_code,
        status="CLAIMED",
    )
    fo.claimed_count += 1
    db.add(claim)
    db.commit()

    merchant = db.get(MerchantProfile, fo.merchant_id)
    m_name = merchant.business_name if merchant else "Local Merchant"
    return FlashClaimResponse(
        flash_offer_id=fo.id,
        claim_code=claim_code,
        merchant_name=m_name,
        title=fo.title,
        discount_amount=_q(fo.discount_amount),
        soundbox_message=fo.soundbox_message,
        claimed_count=fo.claimed_count,
        max_claims=fo.max_claims,
    )


# ==============================================================================
# FEATURE 4 & 5: Safe-to-Spend Today & Silent Drain Watchdog
# ==============================================================================

def _days_until_billing_day(today_day: int, billing_day: int, last_day_of_month: int) -> int:
    target = min(billing_day, last_day_of_month)
    if target >= today_day:
        return target - today_day
    # Next month
    return (last_day_of_month - today_day) + billing_day


def compute_watchdog_and_safe_spend(db: Session, customer: User) -> WatchdogSummaryResponse:
    now = datetime.now()
    today = now.date()
    month_key = today.strftime("%Y-%m")
    _, last_day = calendar.monthrange(today.year, today.month)
    days_remaining = max(1, (last_day - today.day) + 1)

    wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
    wallet_bal = _q(wallet.balance) if wallet else Decimal("0.00")

    overall_budget = db.scalar(
        select(Budget).where(
            Budget.user_id == customer.id,
            Budget.month_key == month_key,
            Budget.category == "ALL",
        )
    )
    monthly_budget_amt = _q(overall_budget.budget_amount) if overall_budget else None

    # Customer spending this month and today
    txs = db.scalars(
        select(Transaction).where(
            Transaction.customer_id == customer.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        ).order_by(Transaction.created_at.desc())
    ).all()

    spent_this_month = Decimal("0.00")
    spent_today = Decimal("0.00")
    grouped_desc: Dict[str, List[Transaction]] = defaultdict(list)

    for t in txs:
        t_dt = _as_utc(t.created_at)
        t_date = t_dt.date()
        amt = _q(t.amount)
        if t_date.year == today.year and t_date.month == today.month:
            spent_this_month += amt
        if t_date == today:
            spent_today += amt
        key = (t.merchant_id or (t.description or "").strip().lower())
        if key:
            grouped_desc[key].append(t)

    # Recurring bills
    bills = db.scalars(
        select(RecurringBill)
        .where(RecurringBill.user_id == customer.id)
        .order_by(RecurringBill.billing_day.asc(), RecurringBill.name.asc())
    ).all()

    bill_responses: List[RecurringBillResponse] = []
    alerts: List[WatchdogAlert] = []
    upcoming_bills_total = Decimal("0.00")
    upcoming_bills_count = 0
    total_active_monthly = Decimal("0.00")
    potential_savings = Decimal("0.00")

    for b in bills:
        amt = _q(b.amount)
        prev = _q(b.previous_amount) if b.previous_amount is not None else None
        hike_amt = Decimal("0.00")
        hike_pct = 0.0
        if prev is not None and amt > prev:
            hike_amt = _q(amt - prev)
            hike_pct = round(float(hike_amt / prev) * 100.0, 1)

        days_due = _days_until_billing_day(today.day, b.billing_day, last_day)
        due_soon = b.status == "ACTIVE" and days_due <= 3

        if b.status == "ACTIVE":
            total_active_monthly += amt
            if b.billing_day >= today.day:
                upcoming_bills_total += amt
                upcoming_bills_count += 1

            if hike_amt > Decimal("0.00"):
                alerts.append(
                    WatchdogAlert(
                        id=f"hike-{b.id}",
                        alert_type="PRICE_HIKE",
                        severity="high",
                        title=f"Silent Price Hike: {b.name} (+{hike_pct:.0f}%)",
                        message=(
                            f"{b.name} jumped from ₹{prev:,.0f} to ₹{amt:,.0f}/month "
                            f"(+₹{hike_amt:,.0f} extra every month, ₹{hike_amt * 12:,.0f}/year)."
                        ),
                        potential_saving=hike_amt,
                    )
                )
                potential_savings += hike_amt

            if due_soon:
                when = "today" if days_due == 0 else f"in {days_due} day{'s' if days_due != 1 else ''}"
                alerts.append(
                    WatchdogAlert(
                        id=f"due-{b.id}",
                        alert_type="RENEWAL_SOON",
                        severity="medium",
                        title=f"Upcoming Renewal: {b.name} due {when}",
                        message=f"₹{amt:,.0f} auto-debit expected on day {b.billing_day} of the month.",
                        potential_saving=Decimal("0.00"),
                    )
                )

            if b.is_unused_flagged:
                alerts.append(
                    WatchdogAlert(
                        id=f"unused-{b.id}",
                        alert_type="UNUSED_SUB",
                        severity="high",
                        title=f"Unused Subscription: {b.name}",
                        message=(
                            f"You flagged {b.name} as rarely used. Pausing or cancelling it saves "
                            f"₹{amt:,.0f}/month (₹{amt * 12:,.0f}/year)."
                        ),
                        potential_saving=amt,
                    )
                )
                potential_savings += amt

        bill_responses.append(
            RecurringBillResponse(
                id=b.id,
                name=b.name,
                category=b.category,
                amount=amt,
                previous_amount=prev,
                price_hike_amount=hike_amt,
                price_hike_pct=hike_pct,
                billing_day=b.billing_day,
                days_until_due=days_due,
                due_soon=due_soon,
                status=b.status,
                is_unused_flagged=b.is_unused_flagged,
                created_at=b.created_at,
            )
        )

    # Smart auto-detection from real payment history: detect repeat merchant/desc with a price jump
    for key, hist in grouped_desc.items():
        if len(hist) >= 2:
            newest = _q(hist[0].amount)
            older = _q(hist[1].amount)
            if older > Decimal("0.00") and newest > older * Decimal("1.10"):
                diff = _q(newest - older)
                label = hist[0].description or hist[0].category
                if hist[0].merchant_id:
                    m = db.get(MerchantProfile, hist[0].merchant_id)
                    if m:
                        label = m.business_name
                alerts.append(
                    WatchdogAlert(
                        id=f"auto-{hist[0].id}",
                        alert_type="AUTO_DETECTED_HIKE",
                        severity="info",
                        title=f"Spend Jump Spotted: {label}",
                        message=(
                            f"Your latest payment to {label} was ₹{newest:,.0f}, up from ₹{older:,.0f} "
                            f"previously (+₹{diff:,.0f}). Track it as a recurring bill if it repeats monthly."
                        ),
                        potential_saving=Decimal("0.00"),
                    )
                )

    # Safe-to-Spend Today math
    if monthly_budget_amt is not None:
        basis = "monthly_budget"
        available_pool = _q(monthly_budget_amt - spent_this_month)
    else:
        basis = "wallet_balance"
        available_pool = wallet_bal

    net_spendable = _q(available_pool - upcoming_bills_total)
    raw_daily = net_spendable / Decimal(days_remaining)
    safe_daily = _q(max(Decimal("0.00"), raw_daily))
    weekday_allow = _q(safe_daily * Decimal("0.88")) if safe_daily > 0 else Decimal("0.00")
    weekend_allow = _q(safe_daily * Decimal("1.30")) if safe_daily > 0 else Decimal("0.00")
    left_today = _q(safe_daily - spent_today)

    if net_spendable <= Decimal("0.00"):
        runway_status = "EXCEEDED"
        headline = "Pause non-essential spends today"
        guidance = (
            f"Your remaining {'budget' if basis == 'monthly_budget' else 'wallet'} "
            f"(₹{available_pool:,.0f}) is fully committed to ₹{upcoming_bills_total:,.0f} in upcoming bills."
        )
    elif safe_daily < Decimal("150.00"):
        runway_status = "TIGHT"
        headline = f"Keep today under ₹{safe_daily:,.0f}"
        guidance = f"Tight runway: ₹{net_spendable:,.0f} left for {days_remaining} days after upcoming bills."
    elif safe_daily < Decimal("400.00"):
        runway_status = "CAUTION"
        headline = f"₹{safe_daily:,.0f}/day safe for {days_remaining} days"
        guidance = (
            f"Aim for ₹{weekday_allow:,.0f} on weekdays so you keep a ₹{weekend_allow:,.0f} weekend buffer."
        )
    else:
        runway_status = "COMFORTABLE"
        headline = f"₹{safe_daily:,.0f}/day safe for {days_remaining} days"
        guidance = (
            f"Healthy runway after holding ₹{upcoming_bills_total:,.0f} for upcoming bills. "
            f"₹{left_today:,.0f} left in today's allowance."
            if left_today >= 0
            else f"You crossed today's ₹{safe_daily:,.0f} pace by ₹{abs(left_today):,.0f}; balance it tomorrow."
        )

    safe_spend = SafeToSpendResponse(
        basis=basis,
        available_pool=available_pool,
        upcoming_bills_total=_q(upcoming_bills_total),
        net_spendable=net_spendable,
        days_remaining_in_month=days_remaining,
        safe_daily_spend=safe_daily,
        weekday_allowance=weekday_allow,
        weekend_allowance=weekend_allow,
        spent_today=_q(spent_today),
        left_today=left_today,
        spent_this_month=_q(spent_this_month),
        monthly_budget=monthly_budget_amt,
        runway_status=runway_status,
        headline=headline,
        guidance=guidance,
        upcoming_bills_count=upcoming_bills_count,
        potential_monthly_savings=_q(potential_savings),
    )

    return WatchdogSummaryResponse(
        safe_to_spend=safe_spend,
        recurring_bills=bill_responses,
        alerts=alerts,
        total_active_monthly_bills=_q(total_active_monthly),
        potential_monthly_savings=_q(potential_savings),
    )


def create_recurring_bill(
    db: Session,
    customer: User,
    payload: RecurringBillCreateRequest,
) -> RecurringBillResponse:
    bill = RecurringBill(
        user_id=customer.id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        amount=_q(payload.amount),
        previous_amount=_q(payload.previous_amount) if payload.previous_amount else None,
        billing_day=payload.billing_day,
        status="ACTIVE",
        is_unused_flagged=payload.is_unused_flagged,
    )
    db.add(bill)
    db.commit()
    db.refresh(bill)
    summary = compute_watchdog_and_safe_spend(db, customer)
    return next(b for b in summary.recurring_bills if b.id == bill.id)


def update_recurring_bill(
    db: Session,
    customer: User,
    bill_id: str,
    payload: RecurringBillUpdateRequest,
) -> RecurringBillResponse:
    bill = db.get(RecurringBill, bill_id)
    if not bill or bill.user_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recurring bill not found.")
    if payload.amount is not None:
        new_amt = _q(payload.amount)
        if new_amt != _q(bill.amount):
            bill.previous_amount = _q(bill.amount)
            bill.amount = new_amt
    if payload.status is not None:
        bill.status = payload.status
    if payload.is_unused_flagged is not None:
        bill.is_unused_flagged = payload.is_unused_flagged
    if payload.billing_day is not None:
        bill.billing_day = payload.billing_day
    db.commit()
    summary = compute_watchdog_and_safe_spend(db, customer)
    return next(b for b in summary.recurring_bills if b.id == bill.id)


def delete_recurring_bill(db: Session, customer: User, bill_id: str) -> None:
    bill = db.get(RecurringBill, bill_id)
    if not bill or bill.user_id != customer.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recurring bill not found.")
    db.delete(bill)
    db.commit()


# ==============================================================================
# HUBS (Customer & Merchant Combined Dashboards)
# ==============================================================================

def get_customer_growth_hub(db: Session, customer: User) -> CustomerGrowthHubResponse:
    my_coupons = db.scalars(
        select(ReferralCoupon)
        .where(ReferralCoupon.source_customer_id == customer.id)
        .order_by(ReferralCoupon.created_at.desc())
    ).all()
    coupon_res = [_referral_to_response(db, c) for c in my_coupons]
    friends_converted = sum(1 for c in my_coupons if c.status == "CLAIMED")
    referral_earnings = sum(
        (_q(c.referrer_reward_amount) for c in my_coupons if c.referrer_reward_credited),
        Decimal("0.00"),
    )

    my_passes = db.scalars(
        select(ComboPass)
        .where(ComboPass.customer_id == customer.id)
        .order_by(ComboPass.created_at.desc())
    ).all()
    pass_res = [_combo_pass_to_response(db, p) for p in my_passes]

    # Determine customer's top spending categories for ML habit match badge
    profile = db.scalar(select(CustomerProfile).where(CustomerProfile.user_id == customer.id))
    top_cats: set[str] = set()
    if profile and profile.preferred_category:
        top_cats.add(profile.preferred_category)
    txs = db.scalars(
        select(Transaction).where(
            Transaction.customer_id == customer.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        )
    ).all()
    cat_totals: Dict[str, float] = defaultdict(float)
    for t in txs:
        cat_totals[t.category] += float(t.amount)
    for cat, _amt in sorted(cat_totals.items(), key=lambda x: -x[1])[:2]:
        top_cats.add(cat)

    flash_rows = db.scalars(
        select(FlashOffer)
        .where(FlashOffer.is_active.is_(True), FlashOffer.expires_at >= _utcnow())
        .order_by(FlashOffer.created_at.desc())
    ).all()
    flash_res = [_flash_to_response(db, fo, customer.id, top_cats) for fo in flash_rows]

    watchdog = compute_watchdog_and_safe_spend(db, customer)

    return CustomerGrowthHubResponse(
        my_referral_coupons=coupon_res,
        friends_converted=friends_converted,
        referral_earnings=_q(referral_earnings),
        combo_passes=pass_res,
        flash_offers=flash_res,
        safe_to_spend=watchdog.safe_to_spend,
        alerts_count=len(watchdog.alerts),
    )


def get_merchant_growth_hub(db: Session, merchant: MerchantProfile) -> MerchantGrowthHubResponse:
    gs = _get_or_create_growth_settings(db, merchant.id)
    coupons = db.scalars(
        select(ReferralCoupon)
        .where(ReferralCoupon.merchant_id == merchant.id)
        .order_by(ReferralCoupon.created_at.desc())
    ).all()
    claimed = [c for c in coupons if c.status == "CLAIMED"]
    new_customers = len({c.claimed_by_customer_id for c in claimed if c.claimed_by_customer_id})

    referral_rev = Decimal("0.00")
    for c in claimed:
        if c.claimed_transaction_id:
            tx = db.get(Transaction, c.claimed_transaction_id)
            if tx:
                referral_rev += _q(tx.amount)

    settings_res = MerchantGrowthSettingsResponse(
        referral_enabled=gs.referral_enabled,
        friend_discount_amount=_q(gs.friend_discount_amount),
        referrer_reward_amount=_q(gs.referrer_reward_amount),
        min_qualifying_spend=_q(gs.min_qualifying_spend),
        total_coupons_issued=len(coupons),
        total_coupons_claimed=len(claimed),
        new_customers_acquired=new_customers,
        total_referral_revenue=_q(referral_rev),
    )

    combos = db.scalars(
        select(NeighborhoodCombo)
        .where(
            (NeighborhoodCombo.trigger_merchant_id == merchant.id)
            | (NeighborhoodCombo.partner_merchant_id == merchant.id)
        )
        .order_by(NeighborhoodCombo.created_at.desc())
    ).all()
    combo_res = [_combo_to_response(db, c) for c in combos]

    flash_rows = db.scalars(
        select(FlashOffer)
        .where(FlashOffer.merchant_id == merchant.id)
        .order_by(FlashOffer.created_at.desc())
    ).all()
    flash_res = [_flash_to_response(db, fo) for fo in flash_rows]

    all_merchants = db.scalars(select(MerchantProfile)).all()
    partners = [
        {
            "merchant_id": m.id,
            "business_name": m.business_name,
            "business_category": m.business_category,
        }
        for m in all_merchants
        if m.id != merchant.id
    ]

    db.commit()
    return MerchantGrowthHubResponse(
        settings=settings_res,
        issued_coupons=[_referral_to_response(db, c) for c in coupons[:20]],
        combos=combo_res,
        flash_offers=flash_res,
        available_partners=partners,
    )


def update_merchant_growth_settings(
    db: Session,
    merchant: MerchantProfile,
    payload: MerchantGrowthSettingsRequest,
) -> MerchantGrowthSettingsResponse:
    gs = _get_or_create_growth_settings(db, merchant.id)
    gs.referral_enabled = payload.referral_enabled
    gs.friend_discount_amount = _q(payload.friend_discount_amount)
    gs.referrer_reward_amount = _q(payload.referrer_reward_amount)
    gs.min_qualifying_spend = _q(payload.min_qualifying_spend)
    db.commit()
    hub = get_merchant_growth_hub(db, merchant)
    return hub.settings


def create_neighborhood_combo(
    db: Session,
    merchant: MerchantProfile,
    payload: NeighborhoodComboCreateRequest,
) -> NeighborhoodComboResponse:
    if payload.partner_merchant_id == merchant.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Choose a different local shop as your Neighborhood Combo partner.",
        )
    partner = db.get(MerchantProfile, payload.partner_merchant_id)
    if not partner:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partner merchant not found.")

    combo = NeighborhoodCombo(
        trigger_merchant_id=merchant.id,
        partner_merchant_id=partner.id,
        title=payload.title.strip(),
        description=(payload.description or "").strip() or None,
        discount_amount=_q(payload.discount_amount),
        min_partner_spend=_q(payload.min_partner_spend),
        valid_hours=payload.valid_hours,
        is_active=True,
    )
    db.add(combo)
    db.commit()
    db.refresh(combo)
    return _combo_to_response(db, combo)


def toggle_neighborhood_combo(
    db: Session,
    merchant: MerchantProfile,
    combo_id: str,
) -> NeighborhoodComboResponse:
    combo = db.get(NeighborhoodCombo, combo_id)
    if not combo or combo.trigger_merchant_id != merchant.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Combo offer not found.")
    combo.is_active = not combo.is_active
    db.commit()
    db.refresh(combo)
    return _combo_to_response(db, combo)


# ==============================================================================
# FEATURE 6: Pre-PIN Smart Intercept (Checkout Budget Guard + Alternatives)
# ==============================================================================

def evaluate_pre_pin_intercept(
    db: Session,
    customer: User,
    amount: Decimal,
    category: str,
    merchant_id: Optional[str] = None,
) -> PrePinInterceptResponse:
    """Evaluate a pending payment against Safe-to-Spend Today and suggest cheaper local deals."""
    amt = _q(amount)
    watchdog = compute_watchdog_and_safe_spend(db, customer)
    sts = watchdog.safe_to_spend
    safe_daily = _q(sts.safe_daily_spend)
    left_today = _q(sts.left_today)

    if safe_daily > Decimal("0.00"):
        days_used = round(float(amt / safe_daily), 1)
    else:
        days_used = 0.0

    is_over = (
        (left_today <= Decimal("0.00") and amt > Decimal("0.00"))
        or (safe_daily > Decimal("0.00") and amt > left_today)
    )
    overage = _q(max(Decimal("0.00"), amt - max(Decimal("0.00"), left_today)))

    unlock_preview: Optional[str] = None
    if merchant_id:
        gs = _get_or_create_growth_settings(db, merchant_id)
        if gs.referral_enabled and amt >= _q(gs.min_qualifying_spend):
            unlock_preview = (
                f"Unlocks a ₹{_q(gs.friend_discount_amount):,.0f} Pass the Treat coupon to share with a friend!"
            )

    alternatives: List[InterceptAlternative] = []
    if is_over:
        now = _utcnow()
        seen_merchants: set[str] = set()
        if merchant_id:
            seen_merchants.add(merchant_id)

        # 1. Check active Flash Offers that cost less than the pending payment
        flash_rows = db.scalars(
            select(FlashOffer)
            .where(FlashOffer.is_active.is_(True), FlashOffer.expires_at >= now)
            .order_by(FlashOffer.discount_amount.desc())
        ).all()
        for fo in flash_rows:
            if fo.merchant_id in seen_merchants or fo.claimed_count >= fo.max_claims:
                continue
            est_spend = _q(max(Decimal("50.00"), fo.min_spend_amount))
            if est_spend < amt:
                m = db.get(MerchantProfile, fo.merchant_id)
                if m:
                    seen_merchants.add(fo.merchant_id)
                    alternatives.append(
                        InterceptAlternative(
                            merchant_id=m.id,
                            merchant_name=m.business_name,
                            category=fo.category,
                            deal_title=f"{fo.title} (₹{_q(fo.discount_amount):,.0f} off Flash Deal)",
                            estimated_spend=est_spend,
                            estimated_savings=_q(amt - est_spend),
                            source_type="FLASH_OFFER",
                        )
                    )
            if len(alternatives) >= 2:
                break

        # 2. Check active Merchant Offers if we still need alternatives
        if len(alternatives) < 2:
            today = datetime.now().date()
            offers = db.scalars(
                select(Offer)
                .where(Offer.is_active.is_(True), Offer.expiry_date >= today)
                .order_by(Offer.discount_percentage.desc())
            ).all()
            for off in offers:
                if off.merchant_id in seen_merchants:
                    continue
                est_spend = _q(max(Decimal("60.00"), off.min_transaction_amount))
                if est_spend < amt:
                    m = db.get(MerchantProfile, off.merchant_id)
                    if m:
                        seen_merchants.add(off.merchant_id)
                        alternatives.append(
                            InterceptAlternative(
                                merchant_id=m.id,
                                merchant_name=m.business_name,
                                category=off.category,
                                deal_title=f"{off.title} ({Decimal(off.discount_percentage):.0f}% off)",
                                estimated_spend=est_spend,
                                estimated_savings=_q(amt - est_spend),
                                source_type="MERCHANT_OFFER",
                            )
                        )
                if len(alternatives) >= 2:
                    break

    if not is_over:
        headline = f"Safe to pay — within today's ₹{left_today:,.0f} allowance"
        guidance = (
            f"After this ₹{amt:,.0f} payment, you still have ₹{_q(left_today - amt):,.0f} left for today."
        )
        status_val = "SAFE"
    else:
        headline = (
            f"Heads up: ₹{amt:,.0f} is ₹{overage:,.0f} above today's remaining ₹{max(Decimal('0.00'), left_today):,.0f} limit"
        )
        guidance = (
            f"This single spend uses {days_used:.1f} days of your ₹{safe_daily:,.0f}/day Safe-to-Spend pace."
            if safe_daily > 0
            else "Your remaining monthly budget is currently committed to upcoming bills."
        )
        status_val = "OVER_DAILY_LIMIT"

    return PrePinInterceptResponse(
        amount=amt,
        safe_daily_spend=safe_daily,
        left_today=left_today,
        days_of_allowance_used=days_used,
        is_over_daily_safe=is_over,
        overage_amount=overage,
        status=status_val,
        headline=headline,
        guidance=guidance,
        unlock_preview=unlock_preview,
        alternatives=alternatives,
    )
