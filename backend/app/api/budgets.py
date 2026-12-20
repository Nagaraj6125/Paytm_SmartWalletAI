"""Customer monthly and category-level budget endpoints."""

from __future__ import annotations

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_customer
from app.database.session import get_db
from app.models.user import User
from app.schemas.engagement import BudgetStatusResponse, BudgetUpsertRequest
from app.services import budget_service

router = APIRouter(prefix="/budgets", tags=["Budgets"])


@router.get("", response_model=List[BudgetStatusResponse])
def get_my_budgets(
    month_key: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return budget_service.list_budgets(db, customer, month_key=month_key)


@router.put("", response_model=BudgetStatusResponse)
def upsert_my_budget(
    payload: BudgetUpsertRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    return budget_service.upsert_budget(db, customer, payload)
