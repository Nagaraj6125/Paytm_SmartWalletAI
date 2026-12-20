"""Wallet, ledger, and customer-to-merchant transaction schemas."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, Field


class WalletResponse(BaseModel):
    wallet_id: str
    user_id: str
    balance: Decimal
    currency: str
    max_topup_limit: Decimal
    simulated_disclaimer: str = (
        "Simulated Demo Wallet balance only. Cannot be withdrawn or transferred to real bank accounts."
    )
    updated_at: datetime


class WalletLedgerEntryResponse(BaseModel):
    id: str
    transaction_id: Optional[str] = None
    entry_type: str
    amount: Decimal
    opening_balance: Decimal
    closing_balance: Decimal
    description: str
    created_at: datetime


class TopUpRequest(BaseModel):
    amount: Decimal = Field(..., gt=0)
    idempotency_key: str = Field(..., min_length=8, max_length=120)
    note: Optional[str] = Field(default="Simulated Demo Wallet Top-Up", max_length=200)


from app.schemas.growth import UnlockedRewardsSummary


class MerchantPaymentRequest(BaseModel):
    merchant_id: Optional[str] = Field(default=None, max_length=36)
    amount: Decimal = Field(..., gt=0)
    category: Optional[str] = Field(default=None, max_length=50)
    description: Optional[str] = Field(default=None, max_length=250)
    idempotency_key: str = Field(..., min_length=8, max_length=120)
    reward_code: Optional[str] = Field(default=None, max_length=24)


class TransactionReceiptResponse(BaseModel):
    transaction_id: str
    reference_code: str
    transaction_type: str
    category: str
    amount: Decimal
    status: str
    description: Optional[str] = None
    merchant_id: Optional[str] = None
    merchant_name: Optional[str] = None
    customer_id: str
    customer_name: Optional[str] = None
    opening_balance: Decimal
    closing_balance: Decimal
    idempotent_replay: bool = False
    created_at: datetime
    unlocked_rewards: Optional[UnlockedRewardsSummary] = None


class TransactionListItem(BaseModel):
    id: str
    reference_code: str
    transaction_type: str
    category: str
    amount: Decimal
    status: str
    failure_reason: Optional[str] = None
    description: Optional[str] = None
    merchant_id: Optional[str] = None
    merchant_name: Optional[str] = None
    customer_id: str
    customer_name: Optional[str] = None
    created_at: datetime


class TransactionListResponse(BaseModel):
    items: List[TransactionListItem]
    total_count: int
