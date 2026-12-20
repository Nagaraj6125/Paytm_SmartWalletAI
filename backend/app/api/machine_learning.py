"""Machine Learning endpoints for K-Means Segmentation and Isolation Forest Anomaly Detection."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.database.session import get_db
from app.ml.ml_engine import detect_user_anomalies, run_customer_segmentation
from app.models.user import User

router = APIRouter(prefix="/ml", tags=["Machine Learning"])


@router.get("/segmentation")
def get_segmentation(
    retrain: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return run_customer_segmentation(db, current_user, force_retrain=retrain)


@router.get("/anomalies")
def get_anomalies(
    retrain: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return detect_user_anomalies(db, current_user, force_retrain=retrain)
