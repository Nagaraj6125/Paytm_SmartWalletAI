"""ORM models for Flip-the-Menu Reverse Auctions & Crowd-Drop Pricing."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.session import Base
from app.models.user import _utcnow, _uuid_str


class DemandRequest(Base):
    """Customer's live 'Flip-the-Menu' reverse auction demand broadcast."""

    __tablename__ = "demand_requests"
    __table_args__ = (
        CheckConstraint("budget_amount > 0", name="ck_demand_budget_pos"),
        Index("ix_demand_status_expires", "status", "expires_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Food")
    budget_amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    craving_note: Mapped[str] = mapped_column(String(200), nullable=False)
    radius_km: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="OPEN")  # OPEN | ACCEPTED | CANCELLED | EXPIRED
    accepted_bid_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    accepted_transaction_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class MerchantBid(Base):
    """Local merchant counter-bid competing for a customer's live demand request."""

    __tablename__ = "merchant_bids"
    __table_args__ = (
        CheckConstraint("bid_price > 0", name="ck_bid_price_pos"),
        CheckConstraint("slots_available >= 1", name="ck_bid_slots_pos"),
        Index("ix_bid_demand_status", "demand_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    demand_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("demand_requests.id", ondelete="CASCADE"), nullable=False
    )
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    offer_title: Mapped[str] = mapped_column(String(160), nullable=False)
    bid_price: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    original_price: Mapped[Decimal | None] = mapped_column(Numeric(14, 2), nullable=True)
    slots_available: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    pickup_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="ACTIVE")  # ACTIVE | ACCEPTED | OUTBID
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class CrowdDropCampaign(Base):
    """Merchant-configured dynamic cashback ladder ('more friends -> cheaper for everyone')."""

    __tablename__ = "crowd_drop_campaigns"
    __table_args__ = (
        CheckConstraint("min_spend_amount >= 0", name="ck_cd_min_spend_non_neg"),
        CheckConstraint("tier1_count >= 2", name="ck_cd_t1_min"),
        CheckConstraint("window_minutes >= 5 AND window_minutes <= 180", name="ck_cd_window"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(150), nullable=False)
    category: Mapped[str] = mapped_column(String(50), nullable=False, default="Food")
    min_spend_amount: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("100.00")
    )
    window_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=15)
    tier1_count: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    tier1_cashback: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("15.00")
    )
    tier2_count: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    tier2_cashback: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("25.00")
    )
    tier3_count: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    tier3_cashback: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("40.00")
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class CrowdDropSession(Base):
    """Live timed group session inside a merchant store where everyone earns cashback together."""

    __tablename__ = "crowd_drop_sessions"
    __table_args__ = (
        Index("ix_cd_session_status", "status", "expires_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    campaign_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("crowd_drop_campaigns.id", ondelete="CASCADE"), nullable=False
    )
    merchant_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("merchant_profiles.id", ondelete="CASCADE"), nullable=False
    )
    join_code: Mapped[str] = mapped_column(String(24), nullable=False, unique=True, index=True)
    host_customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    current_level: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    participant_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="LIVE")  # LIVE | MAXED | EXPIRED
    last_soundbox_message: Mapped[str | None] = mapped_column(String(255), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class CrowdDropParticipant(Base):
    """Tracks each buyer in a Crowd-Drop session and their cumulative cashback credited."""

    __tablename__ = "crowd_drop_participants"
    __table_args__ = (
        UniqueConstraint("session_id", "customer_id", name="uq_cd_participant_session_user"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid_str)
    session_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("crowd_drop_sessions.id", ondelete="CASCADE"), nullable=False
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    transaction_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True
    )
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    cashback_credited: Mapped[Decimal] = mapped_column(
        Numeric(14, 2), nullable=False, default=Decimal("0.00")
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
