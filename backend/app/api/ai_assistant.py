"""Role-scoped Gemini AI Assistant endpoints with deterministic local fallback."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_customer, require_merchant
from app.database.session import get_db
from app.models.user import MerchantProfile, User
from app.schemas.engagement import AIQuestionRequest, AIQuestionResponse
from app.services.ai_assistant_service import (
    answer_customer_question,
    answer_merchant_question,
)

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


@router.post("/customer/ask", response_model=AIQuestionResponse)
def ask_customer_ai(
    payload: AIQuestionRequest,
    customer: User = Depends(require_customer),
    db: Session = Depends(get_db),
):
    answer, engine, grounded = answer_customer_question(db, customer, payload.question)
    return AIQuestionResponse(
        question=payload.question,
        answer=answer,
        engine=engine,
        grounded_metrics=grounded,
    )


@router.post("/merchant/ask", response_model=AIQuestionResponse)
def ask_merchant_ai(
    payload: AIQuestionRequest,
    merchant_ctx: tuple[User, MerchantProfile] = Depends(require_merchant),
    db: Session = Depends(get_db),
):
    user, merchant = merchant_ctx
    answer, engine, grounded = answer_merchant_question(db, merchant, user, payload.question)
    return AIQuestionResponse(
        question=payload.question,
        answer=answer,
        engine=engine,
        grounded_metrics=grounded,
    )
