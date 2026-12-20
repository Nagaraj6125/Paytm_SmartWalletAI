"""ORM models for SmartWallet AI Growth Features:
- Pass the Treat viral referral coupons
- Cross-merchant Neighborhood Combo swaps & customer passes
- Dead-Hour Filler AI Flash Offers & claims
- Recurring Bills for Safe-to-Spend Today & Silent Drain Watchdog
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base
from app.models.user import _utcnow, _uuid_str


class ReferralCoupon(Base):
    """Post-payment 'Pass the Treat' viral coupon minted after a merchant purchase."""

    __tablename__ = "referral_coupons"
    __table_args__ = (
        CheckConstraint("friend_discount_amount > 0", name="ck_ref_friend_disc_pos"),
        CheckConstraint("referrer_reward_amount >= 0", name="ck_ref_reward_non_neg"),
        Index("ix_ref_source_customer", "source_customer_id", "created_at"),
        Index("ix_ref_merchant_status", "merchant_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True, index=True)
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    source_customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    source_transaction_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    friend_discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("40.00")
    )
    referrer_reward_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("25.00")
    )
    min_spend_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("100.00")
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")  # ACTIVE | CLAIMED | EXPIRED
    claimed_by_customer_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    claimed_transaction_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    referrer_reward_credited: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class MerchantGrowthSettings(Base):
    """Per-merchant configuration for viral Pass the Treat offers."""

    __tablename__ = "merchant_growth_settings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    referral_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    friend_discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("40.00")
    )
    referrer_reward_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("25.00")
    )
    min_qualifying_spend: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("100.00")
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )


class NeighborhoodCombo(Base):
    """Cross-merchant cooperative offer linking Shop A purchases to Shop B discounts."""

    __tablename__ = "neighborhood_combos"
    __table_args__ = (
        CheckConstraint("discount_amount > 0", name="ck_combo_disc_pos"),
        CheckConstraint("valid_hours >= 1 AND valid_hours <= 168", name="ck_combo_valid_hours"),
        Index("ix_combo_trigger_active", "trigger_merchant_id", "is_active"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    trigger_merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    partner_merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    min_partner_spend: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("100.00")
    )
    valid_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    swap_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class ComboPass(Base):
    """Time-bound cross-merchant pass unlocked by a customer after paying Shop A."""

    __tablename__ = "combo_passes"
    __table_args__ = (
        Index("ix_combo_pass_customer", "customer_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    combo_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("neighborhood_combos.id", ondelete="SET NULL"), nullable=True
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    source_transaction_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    trigger_merchant_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="SET NULL"), nullable=True
    )
    partner_merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    pass_code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True, index=True)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    min_partner_spend: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")  # ACTIVE | REDEEMED | EXPIRED
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    redeemed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class FlashOffer(Base):
    """Dead-Hour Filler time-window flash offer paired with simulated Paytm Soundbox alert."""

    __tablename__ = "flash_offers"
    __table_args__ = (
        CheckConstraint("discount_amount > 0", name="ck_flash_disc_pos"),
        CheckConstraint("max_claims >= 1 AND max_claims <= 500", name="ck_flash_max_claims"),
        CheckConstraint("start_hour >= 0 AND start_hour <= 23", name="ck_flash_start_hr"),
        CheckConstraint("end_hour >= 0 AND end_hour <= 23", name="ck_flash_end_hr"),
        Index("ix_flash_merchant_active", "merchant_id", "is_active"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False)
    discount_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    min_spend_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("100.00")
    )
    start_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=14)
    end_hour: Mapped[int] = mapped_column(Integer, nullable=False, default=17)
    max_claims: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    claimed_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    target_segment: Mapped[str] = mapped_column(String(80), nullable=False, default="All Nearby Users")
    soundbox_message: Mapped[str] = mapped_column(
        String(255), nullable=False, default="Paytm Flash Deal redeemed! Thank you for visiting."
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class FlashOfferClaim(Base):
    """Tracks a customer claiming a capped Dead-Hour Flash Offer."""

    __tablename__ = "flash_offer_claims"
    __table_args__ = (
        UniqueConstraint("flash_offer_id", "customer_id", name="uq_flash_claim_user"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    flash_offer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("flash_offers.id", ondelete="CASCADE"), nullable=False
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    claim_code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="CLAIMED")
    claimed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class RecurringBill(Base):
    """Customer recurring bill / subscription tracked by Safe-to-Spend & Silent Drain Watchdog."""

    __tablename__ = "recurring_bills"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_recurring_amount_pos"),
        CheckConstraint("billing_day >= 1 AND billing_day <= 28", name="ck_recurring_day_range"),
        Index("ix_recurring_user_status", "user_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Utilities")
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    previous_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    billing_day: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")  # ACTIVE | PAUSED | CANCELLED
    is_unused_flagged: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    last_checked_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow
    )
