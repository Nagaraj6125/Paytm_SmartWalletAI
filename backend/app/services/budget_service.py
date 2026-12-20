"""Monthly and category-level budget management service."""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.engagement import Budget
from app.models.user import User
from app.models.wallet import Transaction
from app.schemas.engagement import BudgetStatusResponse, BudgetUpsertRequest
from app.services.audit_service import record_audit_log


def _budget_warning(utilization_pct: float, threshold_pct: int) -> tuple[str, str]:
    if utilization_pct > 100.0:
        return (
            "Budget Exceeded",
            f"Spending has exceeded your budget ({utilization_pct:.1f}% used). Review non-essential categories.",
        )
    if utilization_pct >= float(threshold_pct):
        return (
            "Approaching Limit",
            f"Spending is at {utilization_pct:.1f}% of your budget (above your {threshold_pct}% alert threshold).",
        )
    if utilization_pct >= 50.0:
        return (
            "Spending Progressing",
            f"You've used {utilization_pct:.1f}% of your budget and remain within your alert threshold.",
        )
    return (
        "Budget Healthy",
        f"Spending is healthy at {utilization_pct:.1f}% of your budget.",
    )


def _month_spend(db: Session, user_id: str, month_key: str, category: str) -> Decimal:
    txs = db.scalars(
        select(Transaction).where(
            Transaction.customer_id == user_id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        )
    ).all()
    total = Decimal("0.00")
    for tx in txs:
        tx_month = tx.created_at.strftime("%Y-%m")
        if tx_month != month_key:
            continue
        if category != "ALL" and tx.category != category:
            continue
        total += Decimal(tx.amount)
    return total.quantize(Decimal("0.01"))


def upsert_budget(db: Session, user: User, payload: BudgetUpsertRequest) -> BudgetStatusResponse:
    """Create or update a total ('ALL') or category-specific monthly budget."""
    cat = payload.category.strip()
    existing = db.scalar(
        select(Budget).where(
            Budget.user_id == user.id,
            Budget.month_key == payload.month_key,
            Budget.category == cat,
        )
    )
    if existing:
        existing.budget_amount = payload.budget_amount
        existing.warning_threshold_pct = payload.warning_threshold_pct
        budget_obj = existing
        action = "BUDGET_UPDATED"
    else:
        budget_obj = Budget(
            user_id=user.id,
            month_key=payload.month_key,
            category=cat,
            budget_amount=payload.budget_amount,
            warning_threshold_pct=payload.warning_threshold_pct,
        )
        db.add(budget_obj)
        action = "BUDGET_CREATED"

    db.flush()
    record_audit_log(
        db,
        action=action,
        resource_type="budget",
        resource_id=budget_obj.id,
        user_id=user.id,
        details={"month_key": payload.month_key, "category": cat, "amount": str(payload.budget_amount)},
    )
    db.commit()
    db.refresh(budget_obj)

    return _to_status_response(db, budget_obj)


def _to_status_response(db: Session, budget_obj: Budget) -> BudgetStatusResponse:
    spent = _month_spend(db, budget_obj.user_id, budget_obj.month_key, budget_obj.category)
    limit_amt = Decimal(budget_obj.budget_amount).quantize(Decimal("0.01"))
    remaining = (limit_amt - spent).quantize(Decimal("0.01"))
    util_pct = round(float(spent / limit_amt) * 100.0, 1) if limit_amt > 0 else 0.0
    label, msg = _budget_warning(util_pct, budget_obj.warning_threshold_pct)
    return BudgetStatusResponse(
        id=budget_obj.id,
        month_key=budget_obj.month_key,
        category=budget_obj.category,
        budget_amount=limit_amt,
        spent_amount=spent,
        remaining_amount=remaining,
        utilization_pct=util_pct,
        warning_threshold_pct=budget_obj.warning_threshold_pct,
        status_label=label,
        status_message=msg,
        updated_at=budget_obj.updated_at,
    )


def list_budgets(
    db: Session,
    user: User,
    month_key: Optional[str] = None,
) -> List[BudgetStatusResponse]:
    """List budgets (filtered by month if provided, or full budget history)."""
    stmt = select(Budget).where(Budget.user_id == user.id)
    if month_key:
        stmt = stmt.where(Budget.month_key == month_key)
    stmt = stmt.order_by(Budget.month_key.desc(), Budget.category.asc())
    rows = db.scalars(stmt).all()
    return [_to_status_response(db, b) for b in rows]
