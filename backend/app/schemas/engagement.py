"""Budgets, offers, redemptions, analytics, ML, and AI assistant schemas."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class BudgetUpsertRequest(BaseModel):
    month_key: str = Field(..., pattern=r"^\d{4}-\d{2}$")
    category: str = Field(default="ALL", min_length=1, max_length=50)
    budget_amount: Decimal = Field(..., gt=0)
    warning_threshold_pct: int = Field(default=80, ge=10, le=100)


class BudgetStatusResponse(BaseModel):
    id: str
    month_key: str
    category: str
    budget_amount: Decimal
    spent_amount: Decimal
    remaining_amount: Decimal
    utilization_pct: float
    warning_threshold_pct: int
    status_label: str
    status_message: str
    updated_at: datetime


class OfferCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=150)
    description: Optional[str] = Field(default=None, max_length=500)
    category: str = Field(..., min_length=2, max_length=50)
    discount_percentage: Decimal = Field(..., gt=0, le=90)
    min_transaction_amount: Decimal = Field(default=Decimal("0.00"), ge=0)
    expiry_date: date


class OfferUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=150)
    description: Optional[str] = Field(default=None, max_length=500)
    category: Optional[str] = Field(default=None, min_length=2, max_length=50)
    discount_percentage: Optional[Decimal] = Field(default=None, gt=0, le=90)
    min_transaction_amount: Optional[Decimal] = Field(default=None, ge=0)
    expiry_date: Optional[date] = None
    is_active: Optional[bool] = None


class OfferResponse(BaseModel):
    id: str
    merchant_id: str
    merchant_name: str
    title: str
    description: Optional[str] = None
    category: str
    discount_percentage: Decimal
    min_transaction_amount: Decimal
    expiry_date: date
    is_active: bool
    redemption_count: int = 0
    created_at: datetime


class RecommendedOfferResponse(OfferResponse):
    relevance_score: float
    eligible_now: bool
    already_redeemed: bool
    why_recommended: str
    engine_type: str = "Rule-Based Recommendation Engine"


class RedemptionResponse(BaseModel):
    id: str
    offer_id: str
    offer_title: str
    merchant_name: str
    discount_percentage: Decimal
    customer_id: str
    status: str
    redeemed_at: datetime


class AIQuestionRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=500)


class AIQuestionResponse(BaseModel):
    question: str
    answer: str
    engine: str
    grounded_metrics: Dict[str, Any]
