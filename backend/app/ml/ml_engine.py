"""Real Scikit-learn K-Means Segmentation & Isolation Forest Anomaly Detection."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import User
from app.models.wallet import Transaction

CORE_CATEGORIES = ["Food", "Grocery", "Shopping", "Travel", "Entertainment", "Utilities", "Other"]
MIN_CUSTOMERS_FOR_CLUSTERING = 6
MIN_TX_FOR_ANOMALY = 15
MIN_USER_TX_FOR_PERSONALIZATION = 3


def _load_completed_payments_df(db: Session) -> pd.DataFrame:
    rows = db.execute(
        select(
            Transaction.id,
            Transaction.reference_code,
            Transaction.customer_id,
            Transaction.merchant_id,
            Transaction.category,
            Transaction.amount,
            Transaction.created_at,
        ).where(
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        )
    ).all()
    if not rows:
        return pd.DataFrame()
    df = pd.DataFrame(
        rows,
        columns=["id", "reference_code", "customer_id", "merchant_id", "category", "amount", "created_at"],
    )
    df["amount"] = df["amount"].astype(float)
    df["created_at"] = pd.to_datetime(df["created_at"], utc=True)
    return df


def _interpret_cluster_label(row: pd.Series) -> tuple[str, str]:
    avg_tx = float(row["avg_transaction_amount"])
    monthly_spend = float(row["monthly_expenditure"])
    freq = float(row["transaction_frequency"])
    shopping_pct = float(row.get("shopping_pct", 0.0))
    food_groc_pct = float(row.get("food_pct", 0.0)) + float(row.get("grocery_pct", 0.0))

    if monthly_spend >= 8000 and avg_tx >= 1500:
        return (
            "High-Value Spenders",
            "High monthly expenditure and ticket size. Strong fit for loyalty perks and premium cashback.",
        )
    if shopping_pct >= 45:
        return (
            "Shopping-Focused Users",
            "Large share of wallet spend concentrated in retail/shopping categories.",
        )
    if freq >= 6 and avg_tx < 600:
        return (
            "Frequent Small Spenders",
            "High transaction cadence with compact average ticket sizes.",
        )
    if food_groc_pct >= 50:
        return (
            "Food & Grocery Regulars",
            "Everyday dining and grocery purchases represent the majority of spending.",
        )
    if freq <= 3:
        return (
            "Occasional Wallet Users",
            "Lower transaction frequency; responsive to reactivation and starter offers.",
        )
    return (
        "Balanced Multi-Category Users",
        "Diversified wallet spending across multiple merchant categories.",
    )


def run_customer_segmentation(
    db: Session,
    current_user: User,
    force_retrain: bool = False,
) -> Dict[str, Any]:
    """Run K-Means customer segmentation across aggregated customer features or return honest status."""
    df = _load_completed_payments_df(db)
    user_tx_count = int((df["customer_id"] == current_user.id).sum()) if not df.empty else 0

    if df.empty or df["customer_id"].nunique() < MIN_CUSTOMERS_FOR_CLUSTERING:
        active_customers = int(df["customer_id"].nunique()) if not df.empty else 0
        return {
            "status": "insufficient_data",
            "message": (
                f"Insufficient platform activity to train a reliable K-Means segmentation model "
                f"({active_customers}/{MIN_CUSTOMERS_FOR_CLUSTERING} active paying customers available)."
            ),
            "active_customers": active_customers,
            "required_customers": MIN_CUSTOMERS_FOR_CLUSTERING,
            "your_transaction_count": user_tx_count,
            "your_segment": None,
            "silhouette_scores": {},
            "clusters": [],
        }

    if current_user.role == "customer" and user_tx_count < MIN_USER_TX_FOR_PERSONALIZATION:
        user_state = {
            "status": "collecting_activity",
            "message": (
                f"Collecting your spending activity ({user_tx_count}/{MIN_USER_TX_FOR_PERSONALIZATION} "
                "completed payments). Make a few more simulated payments to unlock your personal segment."
            ),
        }
    else:
        user_state = None

    # Aggregate customer-level features
    now_utc = datetime.now(timezone.utc)
    thirty_days_ago = now_utc - timedelta(days=30)

    agg = df.groupby("customer_id", as_index=False).agg(
        avg_transaction_amount=("amount", "mean"),
        total_spend=("amount", "sum"),
        transaction_frequency=("id", "count"),
    )
    monthly_df = (
        df[df["created_at"] >= thirty_days_ago]
        .groupby("customer_id", as_index=False)["amount"]
        .sum()
        .rename(columns={"amount": "monthly_expenditure"})
    )
    agg = agg.merge(monthly_df, on="customer_id", how="left")
    agg["monthly_expenditure"] = agg["monthly_expenditure"].fillna(agg["total_spend"])

    cat_pivot = (
        df.pivot_table(
            index="customer_id",
            columns="category",
            values="amount",
            aggfunc="sum",
            fill_value=0.0,
        )
        .reindex(columns=CORE_CATEGORIES, fill_value=0.0)
        .reset_index()
    )
    features_df = agg.merge(cat_pivot, on="customer_id", how="left").fillna(0.0)
    for cat in CORE_CATEGORIES:
        features_df[f"{cat.lower()}_pct"] = np.where(
            features_df["total_spend"] > 0,
            (features_df[cat] / features_df["total_spend"]) * 100.0,
            0.0,
        )

    feature_cols = [
        "avg_transaction_amount",
        "monthly_expenditure",
        "transaction_frequency",
    ] + [f"{cat.lower()}_pct" for cat in CORE_CATEGORIES]

    X = features_df[feature_cols].values
    n_samples = len(features_df)
    max_k = min(6, n_samples - 1)

    model_path = settings.ml_artifacts_dir / "kmeans_segmentation.joblib"
    bundle = None
    if model_path.exists() and not force_retrain:
        try:
            loaded = joblib.load(model_path)
            if loaded.get("n_samples") == n_samples and loaded.get("feature_cols") == feature_cols:
                bundle = loaded
        except Exception:
            bundle = None

    if bundle is None:
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)
        silhouette_scores: Dict[int, float] = {}
        models: Dict[int, KMeans] = {}
        for k in range(2, max_k + 1):
            km = KMeans(n_clusters=k, random_state=42, n_init=10)
            labels = km.fit_predict(X_scaled)
            if len(set(labels)) < 2:
                continue
            silhouette_scores[k] = round(float(silhouette_score(X_scaled, labels)), 4)
            models[k] = km

        if not silhouette_scores:
            return {
                "status": "insufficient_data",
                "message": "Customer transactions are currently too uniform to form distinct clusters.",
                "active_customers": n_samples,
                "required_customers": MIN_CUSTOMERS_FOR_CLUSTERING,
                "your_transaction_count": user_tx_count,
                "your_segment": user_state,
                "silhouette_scores": {},
                "clusters": [],
            }

        best_k = max(silhouette_scores, key=lambda k: silhouette_scores[k])
        bundle = {
            "scaler": scaler,
            "kmeans": models[best_k],
            "best_k": best_k,
            "silhouette_scores": silhouette_scores,
            "feature_cols": feature_cols,
            "n_samples": n_samples,
        }
        joblib.dump(bundle, model_path)

    X_scaled = bundle["scaler"].transform(X)
    features_df["cluster_id"] = bundle["kmeans"].predict(X_scaled)

    summary = (
        features_df.groupby("cluster_id", as_index=False)
        .agg(
            customer_count=("customer_id", "count"),
            avg_transaction_amount=("avg_transaction_amount", "mean"),
            monthly_expenditure=("monthly_expenditure", "mean"),
            transaction_frequency=("transaction_frequency", "mean"),
            food_pct=("food_pct", "mean"),
            grocery_pct=("grocery_pct", "mean"),
            shopping_pct=("shopping_pct", "mean"),
            travel_pct=("travel_pct", "mean"),
            entertainment_pct=("entertainment_pct", "mean"),
        )
        .sort_values("monthly_expenditure", ascending=False)
    )

    clusters_out: List[Dict[str, Any]] = []
    cluster_labels_map: Dict[int, Dict[str, str]] = {}
    used_names: Dict[str, int] = defaultdict(int)
    for _, row in summary.iterrows():
        cid = int(row["cluster_id"])
        base_name, significance = _interpret_cluster_label(row)
        used_names[base_name] += 1
        label = base_name if used_names[base_name] == 1 else f"{base_name} ({used_names[base_name]})"
        cluster_labels_map[cid] = {"label": label, "significance": significance}
        clusters_out.append(
            {
                "cluster_id": cid,
                "segment_label": label,
                "business_significance": significance,
                "customer_count": int(row["customer_count"]),
                "avg_transaction_amount": round(float(row["avg_transaction_amount"]), 2),
                "avg_monthly_expenditure": round(float(row["monthly_expenditure"]), 2),
                "avg_transaction_frequency": round(float(row["transaction_frequency"]), 1),
                "top_categories": {
                    "Food": round(float(row["food_pct"]), 1),
                    "Grocery": round(float(row["grocery_pct"]), 1),
                    "Shopping": round(float(row["shopping_pct"]), 1),
                    "Travel": round(float(row["travel_pct"]), 1),
                    "Entertainment": round(float(row["entertainment_pct"]), 1),
                },
            }
        )

    your_segment = user_state
    if your_segment is None and current_user.role == "customer":
        u_row = features_df[features_df["customer_id"] == current_user.id]
        if not u_row.empty:
            cid = int(u_row.iloc[0]["cluster_id"])
            your_segment = {
                "status": "assigned",
                "cluster_id": cid,
                "segment_label": cluster_labels_map[cid]["label"],
                "business_significance": cluster_labels_map[cid]["significance"],
                "avg_transaction_amount": round(float(u_row.iloc[0]["avg_transaction_amount"]), 2),
                "monthly_expenditure": round(float(u_row.iloc[0]["monthly_expenditure"]), 2),
                "transaction_frequency": int(u_row.iloc[0]["transaction_frequency"]),
            }

    return {
        "status": "trained",
        "message": f"K-Means trained on {n_samples} customers (optimal K={bundle['best_k']}).",
        "best_k": int(bundle["best_k"]),
        "active_customers": n_samples,
        "required_customers": MIN_CUSTOMERS_FOR_CLUSTERING,
        "your_transaction_count": user_tx_count,
        "your_segment": your_segment,
        "silhouette_scores": {str(k): v for k, v in bundle["silhouette_scores"].items()},
        "clusters": clusters_out,
    }


def detect_user_anomalies(
    db: Session,
    current_user: User,
    force_retrain: bool = False,
) -> Dict[str, Any]:
    """Run Isolation Forest on completed transactions and return user-scoped statistical anomalies."""
    df = _load_completed_payments_df(db)
    user_df = df[df["customer_id"] == current_user.id] if not df.empty else pd.DataFrame()

    if df.empty or len(df) < MIN_TX_FOR_ANOMALY:
        total_tx = len(df)
        return {
            "status": "insufficient_data",
            "message": (
                f"Insufficient transaction history ({total_tx}/{MIN_TX_FOR_ANOMALY} completed platform "
                "payments) to train Isolation Forest anomaly detection reliably."
            ),
            "total_transactions_analyzed": len(user_df),
            "flagged_transactions": [],
            "disclaimer": "Statistical anomaly detection highlights unusual amounts only and does not establish fraud.",
        }

    if current_user.role == "customer" and len(user_df) < MIN_USER_TX_FOR_PERSONALIZATION:
        return {
            "status": "collecting_activity",
            "message": (
                f"You have {len(user_df)} completed payments. At least {MIN_USER_TX_FOR_PERSONALIZATION} payments "
                "are needed to establish your personal historical spending baseline."
            ),
            "total_transactions_analyzed": len(user_df),
            "flagged_transactions": [],
            "disclaimer": "Statistical anomaly detection highlights unusual amounts only and does not establish fraud.",
        }

    stats = df.groupby("customer_id", as_index=False).agg(
        customer_avg=("amount", "mean"),
        customer_freq=("id", "count"),
    )
    feat_df = df.merge(stats, on="customer_id", how="left")
    feat_df["deviation"] = feat_df["amount"] - feat_df["customer_avg"]
    feat_df["ratio_to_avg"] = feat_df["amount"] / feat_df["customer_avg"].clip(lower=1.0)

    feature_cols = ["amount", "customer_avg", "deviation", "ratio_to_avg", "customer_freq"]
    X = feat_df[feature_cols].values

    model_path = settings.ml_artifacts_dir / "isolation_forest_anomaly.joblib"
    bundle = None
    if model_path.exists() and not force_retrain:
        try:
            loaded = joblib.load(model_path)
            if loaded.get("n_samples") == len(feat_df):
                bundle = loaded
        except Exception:
            bundle = None

    if bundle is None:
        scaler = StandardScaler()
        X_scaled = scaler.fit_transform(X)
        iso = IsolationForest(contamination=0.08, n_estimators=120, random_state=42)
        iso.fit(X_scaled)
        bundle = {"scaler": scaler, "iso": iso, "n_samples": len(feat_df)}
        joblib.dump(bundle, model_path)

    X_scaled = bundle["scaler"].transform(X)
    feat_df["pred"] = bundle["iso"].predict(X_scaled)
    feat_df["score"] = bundle["iso"].decision_function(X_scaled)

    # Strictly filter to authorized scope (customer sees ONLY their own transactions)
    if current_user.role == "customer":
        scoped = feat_df[feat_df["customer_id"] == current_user.id].copy()
    else:
        scoped = feat_df[feat_df["merchant_id"].notna()].copy()

    anomalies = scoped[scoped["pred"] == -1].sort_values(by=["score", "amount"], ascending=[True, False])

    flagged = []
    for _, r in anomalies.iterrows():
        ratio = float(r["ratio_to_avg"])
        amt = round(float(r["amount"]), 2)
        avg = round(float(r["customer_avg"]), 2)
        if ratio >= 1.8:
            reason = f"Amount ₹{amt:,.2f} is {ratio:.1f}x higher than the historical average of ₹{avg:,.2f}."
        else:
            reason = f"Transaction ₹{amt:,.2f} deviated statistically from baseline pattern (avg ₹{avg:,.2f})."
        flagged.append(
            {
                "transaction_id": r["id"],
                "reference_code": r["reference_code"],
                "category": r["category"],
                "amount": amt,
                "customer_avg_amount": avg,
                "ratio_to_avg": round(ratio, 2),
                "anomaly_score": round(float(r["score"]), 4),
                "reason": reason,
                "created_at": r["created_at"].isoformat(),
            }
        )

    return {
        "status": "trained",
        "message": f"Analyzed {len(scoped)} completed transactions using Isolation Forest.",
        "total_transactions_analyzed": len(scoped),
        "flagged_transactions": flagged,
        "disclaimer": "Statistical anomaly detection highlights unusual amounts only and does not establish fraud.",
    }
