"""Customer-to-merchant simulated payments and role-scoped transaction history endpoints."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_customer
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.models.wallet import Transaction
from app.schemas.wallet import (
    MerchantPaymentRequest,
    TransactionListItem,
    TransactionListResponse,
    TransactionReceiptResponse,
)
from app.services.wallet_service import pay_registered_merchant

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.post("/pay", response_model=TransactionReceiptResponse, status_code=status.HTTP_201_CREATED)
def make_merchant_payment(
    request: Request,
    payload: MerchantPaymentRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    ip = request.client.host if request.client else None
    return pay_registered_merchant(db, customer, payload, ip_address=ip)


@router.get("", response_model=TransactionListResponse)
def list_my_transactions(
    category: Optional[str] = Query(default=None),
    tx_status: Optional[str] = Query(default=None, alias="status"),
    transaction_type: Optional[str] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List transactions strictly scoped to the authenticated customer or merchant."""
    if current_user.role == "customer":
        stmt = select(Transaction).where(Transaction.customer_id == current_user.id)
    else:
        merchant = db.scalar(select(MerchantProfile).where(MerchantProfile.user_id == current_user.id))
        if not merchant:
            return TransactionListResponse(items=[], total_count=0)
        stmt = select(Transaction).where(
            Transaction.merchant_id == merchant.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
        )

    stmt = stmt.order_by(Transaction.created_at.desc())
    rows = db.scalars(stmt).all()

    merchants_map = {m.id: m.business_name for m in db.scalars(select(MerchantProfile)).all()}
    users_map = {u.id: u.full_name for u in db.scalars(select(User)).all()}

    items = []
    for t in rows:
        t_date = t.created_at.date()
        if category and category != "ALL" and t.category != category:
            continue
        if tx_status and tx_status != "ALL" and t.status != tx_status:
            continue
        if transaction_type and transaction_type != "ALL" and t.transaction_type != transaction_type:
            continue
        if start_date and t_date < start_date:
            continue
        if end_date and t_date > end_date:
            continue

        items.append(
            TransactionListItem(
                id=t.id,
                reference_code=t.reference_code,
                transaction_type=t.transaction_type,
                category=t.category,
                amount=Decimal(t.amount),
                status=t.status,
                failure_reason=t.failure_reason,
                description=t.description,
                merchant_id=t.merchant_id,
                merchant_name=merchants_map.get(t.merchant_id) if t.merchant_id else None,
                customer_id=t.customer_id,
                customer_name=users_map.get(t.customer_id) if current_user.role == "merchant" else current_user.full_name,
                created_at=t.created_at,
            )
        )

    return TransactionListResponse(items=items, total_count=len(items))
