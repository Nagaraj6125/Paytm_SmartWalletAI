"""Atomic wallet, append-only ledger, and customer-to-merchant payment service."""

from __future__ import annotations

import secrets
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.session import sqlite_write_lock
from app.models.user import MerchantProfile, User
from app.models.wallet import Transaction, Wallet, WalletLedger
from app.schemas.growth import UnlockedRewardsSummary
from app.schemas.wallet import MerchantPaymentRequest, TopUpRequest, TransactionReceiptResponse
from app.services.audit_service import record_audit_log
from app.services.growth_service import (
    apply_reward_code_during_payment,
    mint_post_payment_rewards,
)

TWO_PLACES = Decimal("0.01")


def _quantize(val: Decimal) -> Decimal:
    return Decimal(val).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _generate_ref_code(prefix: str) -> str:
    return f"{prefix}-{secrets.token_hex(5).upper()}"


def _lock_wallet_for_user(db: Session, user_id: str) -> Wallet:
    stmt = select(Wallet).where(Wallet.user_id == user_id)
    bind = db.get_bind()
    if bind is not None and bind.dialect.name != "sqlite":
        stmt = stmt.with_for_update()
    wallet = db.scalar(stmt)
    if not wallet:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer wallet not found.")
    return wallet


def _replay_receipt_if_exists(
    db: Session,
    idempotency_key: str,
    customer: User,
) -> Optional[TransactionReceiptResponse]:
    existing_tx = db.scalar(select(Transaction).where(Transaction.idempotency_key == idempotency_key))
    if not existing_tx:
        return None
    if existing_tx.customer_id != customer.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Idempotency key belongs to another request.",
        )
    ledger = db.scalar(
        select(WalletLedger).where(WalletLedger.transaction_id == existing_tx.id)
    )
    merchant_name = None
    if existing_tx.merchant_id:
        m = db.get(MerchantProfile, existing_tx.merchant_id)
        merchant_name = m.business_name if m else None
    return TransactionReceiptResponse(
        transaction_id=existing_tx.id,
        reference_code=existing_tx.reference_code,
        transaction_type=existing_tx.transaction_type,
        category=existing_tx.category,
        amount=_quantize(existing_tx.amount),
        status=existing_tx.status,
        description=existing_tx.description,
        merchant_id=existing_tx.merchant_id,
        merchant_name=merchant_name,
        customer_id=customer.id,
        customer_name=customer.full_name,
        opening_balance=_quantize(ledger.opening_balance) if ledger else Decimal("0.00"),
        closing_balance=_quantize(ledger.closing_balance) if ledger else Decimal("0.00"),
        idempotent_replay=True,
        created_at=existing_tx.created_at,
    )


def topup_demo_wallet(
    db: Session,
    customer: User,
    payload: TopUpRequest,
    ip_address: Optional[str] = None,
) -> TransactionReceiptResponse:
    """Atomically credit simulated funds to a customer's wallet and append ledger entry."""
    amount = _quantize(payload.amount)
    if amount <= Decimal("0.00"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Top-up amount must be positive.")

    with sqlite_write_lock:
        replay = _replay_receipt_if_exists(db, payload.idempotency_key, customer)
        if replay:
            return replay

        wallet = _lock_wallet_for_user(db, customer.id)
        max_limit = _quantize(wallet.max_topup_limit)
        if amount > max_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Top-up exceeds maximum single top-up limit of ₹{max_limit:,.2f}.",
            )

        opening = _quantize(wallet.balance)
        closing = _quantize(opening + amount)
        wallet.balance = closing

        desc = (payload.note or "Simulated Demo Wallet Top-Up").strip()
        tx = Transaction(
            reference_code=_generate_ref_code("TOP"),
            customer_id=customer.id,
            merchant_id=None,
            transaction_type="TOPUP",
            category="Wallet Top-Up",
            amount=amount,
            status="COMPLETED",
            description=desc,
            idempotency_key=payload.idempotency_key,
        )
        db.add(tx)
        db.flush()

        ledger = WalletLedger(
            wallet_id=wallet.id,
            transaction_id=tx.id,
            entry_type="CREDIT",
            amount=amount,
            opening_balance=opening,
            closing_balance=closing,
            description=desc,
            idempotency_key=f"LED-{payload.idempotency_key}",
        )
        db.add(ledger)

        record_audit_log(
            db,
            action="WALLET_TOPUP",
            resource_type="wallet",
            resource_id=wallet.id,
            user_id=customer.id,
            details={"amount": str(amount), "reference_code": tx.reference_code},
            ip_address=ip_address,
        )
        db.commit()
        db.refresh(tx)

        return TransactionReceiptResponse(
            transaction_id=tx.id,
            reference_code=tx.reference_code,
            transaction_type=tx.transaction_type,
            category=tx.category,
            amount=amount,
            status=tx.status,
            description=tx.description,
            merchant_id=None,
            merchant_name=None,
            customer_id=customer.id,
            customer_name=customer.full_name,
            opening_balance=opening,
            closing_balance=closing,
            idempotent_replay=False,
            created_at=tx.created_at,
        )


def pay_registered_merchant(
    db: Session,
    customer: User,
    payload: MerchantPaymentRequest,
    ip_address: Optional[str] = None,
) -> TransactionReceiptResponse:
    """Atomically debit customer wallet and credit merchant revenue via central transaction record."""
    amount = _quantize(payload.amount)
    if amount <= Decimal("0.00"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Payment amount must be positive.")

    max_pay = _quantize(settings.MAX_PAYMENT_LIMIT)
    if amount > max_pay:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment exceeds maximum single transaction limit of ₹{max_pay:,.2f}.",
        )

    with sqlite_write_lock:
        replay = _replay_receipt_if_exists(db, payload.idempotency_key, customer)
        if replay:
            return replay

        merchant: MerchantProfile | None = None
        if payload.merchant_id:
            merchant = db.get(MerchantProfile, payload.merchant_id)
            if not merchant:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Merchant not found.")

            merchant_owner = db.get(User, merchant.user_id)
            if not merchant_owner or not merchant_owner.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Selected merchant is not currently active.",
                )

        wallet = _lock_wallet_for_user(db, customer.id)
        opening = _quantize(wallet.balance)
        if opening < amount:
            record_audit_log(
                db,
                action="MERCHANT_PAYMENT_REJECTED_INSUFFICIENT_FUNDS",
                resource_type="wallet",
                resource_id=wallet.id,
                user_id=customer.id,
                details={
                    "requested": str(amount),
                    "available": str(opening),
                    "merchant_id": merchant.id if merchant else None,
                },
                ip_address=ip_address,
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient wallet balance (Available: ₹{opening:,.2f}, Required: ₹{amount:,.2f}).",
            )

        closing = _quantize(opening - amount)
        wallet.balance = closing

        if merchant:
            category = (payload.category or merchant.business_category).strip()
            desc = (payload.description or f"Simulated payment to {merchant.business_name}").strip()
        else:
            category = (payload.category or "Food").strip()
            desc = (payload.description or f"Self-logged {category} spending").strip()

        tx = Transaction(
            reference_code=_generate_ref_code("PAY" if merchant else "EXP"),
            customer_id=customer.id,
            merchant_id=merchant.id if merchant else None,
            transaction_type="MERCHANT_PAYMENT",
            category=category,
            amount=amount,
            status="COMPLETED",
            description=desc,
            idempotency_key=payload.idempotency_key,
        )
        db.add(tx)
        db.flush()

        ledger = WalletLedger(
            wallet_id=wallet.id,
            transaction_id=tx.id,
            entry_type="DEBIT",
            amount=amount,
            opening_balance=opening,
            closing_balance=closing,
            description=desc,
            idempotency_key=f"LED-{payload.idempotency_key}",
        )
        db.add(ledger)

        record_audit_log(
            db,
            action="MERCHANT_PAYMENT" if merchant else "SELF_SPENDING_LOGGED",
            resource_type="transaction",
            resource_id=tx.id,
            user_id=customer.id,
            details={
                "merchant_id": merchant.id if merchant else None,
                "amount": str(amount),
                "reference_code": tx.reference_code,
            },
            ip_address=ip_address,
        )

        unlocked: UnlockedRewardsSummary | None = None
        applied_msg = None
        discount_credited = Decimal("0.00")
        if payload.reward_code and payload.reward_code.strip():
            applied_msg, discount_credited = apply_reward_code_during_payment(
                db, customer, merchant, tx, payload.reward_code
            )
            db.refresh(wallet)
            closing = _quantize(wallet.balance)

        minted_ref = None
        minted_combo = None
        if merchant:
            minted_ref, minted_combo = mint_post_payment_rewards(db, customer, merchant, tx)

        if minted_ref or minted_combo or applied_msg:
            unlocked = UnlockedRewardsSummary(
                referral_coupon=minted_ref,
                combo_pass=minted_combo,
                applied_code_message=applied_msg,
                discount_credited=discount_credited,
            )

        db.commit()
        db.refresh(tx)

        return TransactionReceiptResponse(
            transaction_id=tx.id,
            reference_code=tx.reference_code,
            transaction_type=tx.transaction_type,
            category=tx.category,
            amount=amount,
            status=tx.status,
            description=tx.description,
            merchant_id=merchant.id if merchant else None,
            merchant_name=merchant.business_name if merchant else None,
            customer_id=customer.id,
            customer_name=customer.full_name,
            opening_balance=opening,
            closing_balance=closing,
            idempotent_replay=False,
            created_at=tx.created_at,
            unlocked_rewards=unlocked,
        )
