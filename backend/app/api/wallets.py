"""Customer wallet balance, top-up, and append-only ledger endpoints."""

from __future__ import annotations

from decimal import Decimal
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_customer
from app.database.session import get_db
from app.models.user import User
from app.models.wallet import Wallet, WalletLedger
from app.schemas.wallet import (
    TopUpRequest,
    TransactionReceiptResponse,
    WalletLedgerEntryResponse,
    WalletResponse,
)
from app.services.wallet_service import topup_demo_wallet

router = APIRouter(prefix="/wallets", tags=["Wallets"])


@router.get("/me", response_model=WalletResponse)
def get_my_wallet(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallet not found.")
    return WalletResponse(
        wallet_id=wallet.id,
        user_id=customer.id,
        balance=Decimal(wallet.balance),
        currency=wallet.currency,
        max_topup_limit=Decimal(wallet.max_topup_limit),
        updated_at=wallet.updated_at,
    )


@router.post("/topup", response_model=TransactionReceiptResponse, status_code=status.HTTP_201_CREATED)
def add_demo_money(
    request: Request,
    payload: TopUpRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    return topup_demo_wallet(db, customer, payload, ip_address=ip)


@router.get("/ledger", response_model=List[WalletLedgerEntryResponse])
def get_wallet_ledger(
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Wallet not found.")

    entries = db.scalars(
        select(WalletLedger)
        .where(WalletLedger.wallet_id == wallet.id)
        .order_by(WalletLedger.created_at.desc())
    ).all()
    return [
        WalletLedgerEntryResponse(
            id=e.id,
            transaction_id=e.transaction_id,
            entry_type=e.entry_type,
            amount=Decimal(e.amount),
            opening_balance=Decimal(e.opening_balance),
            closing_balance=Decimal(e.closing_balance),
            description=e.description,
            created_at=e.created_at,
        )
        for e in entries
    ]
