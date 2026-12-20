"""Real-time customer and merchant analytics calculated strictly from DB records."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, Optional

import numpy as np
import pandas as pd
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.engagement import Budget, Offer, Redemption
from app.models.user import MerchantProfile, User
from app.models.wallet import Transaction, Wallet


def _current_month_key() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m")


def _to_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def get_customer_spending_analytics(
    db: Session,
    customer: User,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    month: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
) -> Dict[str, Any]:
    """Calculate customer spending metrics, trends, and budget utilization from own DB rows."""
    wallet = db.scalar(select(Wallet).where(Wallet.user_id == customer.id))
    wallet_balance = float(wallet.balance) if wallet else 0.0

    stmt = (
        select(
            Transaction.id,
            Transaction.reference_code,
            Transaction.merchant_id,
            Transaction.transaction_type,
            Transaction.category,
            Transaction.amount,
            Transaction.status,
            Transaction.created_at,
        )
        .where(
            Transaction.customer_id == customer.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
        )
        .order_by(Transaction.created_at.desc())
    )
    rows = db.execute(stmt).all()

    now_utc = datetime.now(timezone.utc)
    active_month = month or _current_month_key()

    # Budget for active month
    total_budget_row = db.scalar(
        select(Budget).where(
            Budget.user_id == customer.id,
            Budget.month_key == active_month,
            Budget.category == "ALL",
        )
    )
    monthly_budget = float(total_budget_row.budget_amount) if total_budget_row else None

    if not rows:
        return {
            "wallet_balance": round(wallet_balance, 2),
            "total_spending": 0.0,
            "monthly_spending": 0.0,
            "previous_month_spending": 0.0,
            "mom_change_pct": 0.0,
            "weekly_spending": 0.0,
            "transaction_count": 0,
            "average_transaction_amount": 0.0,
            "highest_spending_category": None,
            "monthly_budget": monthly_budget,
            "remaining_budget": round(monthly_budget, 2) if monthly_budget is not None else None,
            "budget_utilization_pct": 0.0 if monthly_budget is not None else None,
            "category_breakdown": [],
            "daily_trend": [],
            "monthly_trend": [],
            "unusual_indicators": [],
        }

    df = pd.DataFrame(
        rows,
        columns=["id", "reference_code", "merchant_id", "transaction_type", "category", "amount", "status", "created_at"],
    )
    df["amount"] = df["amount"].astype(float)
    df["created_at"] = pd.to_datetime(df["created_at"], utc=True)
    df["tx_date"] = df["created_at"].dt.date
    df["month_key"] = df["created_at"].dt.strftime("%Y-%m")

    # Monthly metrics from COMPLETED payments
    completed_all = df[df["status"] == "COMPLETED"].copy()
    monthly_spending = float(completed_all[completed_all["month_key"] == active_month]["amount"].sum())

    # Previous month relative to active_month
    year_num, mon_num = map(int, active_month.split("-"))
    prev_mon = f"{year_num - 1}-12" if mon_num == 1 else f"{year_num}-{mon_num - 1:02d}"
    prev_month_spending = float(completed_all[completed_all["month_key"] == prev_mon]["amount"].sum())
    mom_change_pct = (
        round(((monthly_spending - prev_month_spending) / prev_month_spending) * 100.0, 1)
        if prev_month_spending > 0
        else 0.0
    )

    seven_days_ago = now_utc - timedelta(days=7)
    weekly_spending = float(completed_all[completed_all["created_at"] >= seven_days_ago]["amount"].sum())

    # Apply UI filters
    filtered = df.copy()
    if status_filter and status_filter != "ALL":
        filtered = filtered[filtered["status"] == status_filter]
    else:
        filtered = filtered[filtered["status"] == "COMPLETED"]

    if month:
        filtered = filtered[filtered["month_key"] == month]
    if start_date:
        filtered = filtered[filtered["tx_date"] >= start_date]
    if end_date:
        filtered = filtered[filtered["tx_date"] <= end_date]
    if category and category != "ALL":
        filtered = filtered[filtered["category"] == category]

    total_spending = round(float(filtered["amount"].sum()), 2) if not filtered.empty else 0.0
    tx_count = int(len(filtered))
    avg_tx = round(float(filtered["amount"].mean()), 2) if tx_count > 0 else 0.0

    if not filtered.empty:
        cat_df = (
            filtered.groupby("category", as_index=False)
            .agg(total_amount=("amount", "sum"), transaction_count=("id", "count"))
            .sort_values("total_amount", ascending=False)
        )
        cat_breakdown = [
            {
                "category": str(r["category"]),
                "total_amount": round(float(r["total_amount"]), 2),
                "transaction_count": int(r["transaction_count"]),
                "share_pct": round((float(r["total_amount"]) / total_spending) * 100.0, 1)
                if total_spending > 0
                else 0.0,
            }
            for _, r in cat_df.iterrows()
        ]
        highest_cat = cat_breakdown[0]["category"]

        daily_df = (
            filtered.groupby("tx_date", as_index=False)["amount"]
            .sum()
            .sort_values("tx_date")
        )
        daily_trend = [
            {"date": r["tx_date"].isoformat(), "amount": round(float(r["amount"]), 2)}
            for _, r in daily_df.iterrows()
        ]

        monthly_df = (
            filtered.groupby("month_key", as_index=False)
            .agg(amount=("amount", "sum"), count=("id", "count"))
            .sort_values("month_key")
        )
        monthly_trend = [
            {"month": str(r["month_key"]), "amount": round(float(r["amount"]), 2), "count": int(r["count"])}
            for _, r in monthly_df.iterrows()
        ]
    else:
        cat_breakdown = []
        highest_cat = None
        daily_trend = []
        monthly_trend = []

    # Statistical unusual indicator for customer's own completed payments
    unusual = []
    if len(completed_all) >= 4:
        mean_amt = float(completed_all["amount"].mean())
        std_amt = float(completed_all["amount"].std(ddof=0))
        threshold = max(mean_amt * 2.2, mean_amt + 2.0 * std_amt)
        outliers = completed_all[completed_all["amount"] > threshold].head(5)
        for _, r in outliers.iterrows():
            unusual.append(
                {
                    "transaction_id": r["id"],
                    "reference_code": r["reference_code"],
                    "category": r["category"],
                    "amount": round(float(r["amount"]), 2),
                    "baseline_avg": round(mean_amt, 2),
                    "note": (
                        f"Statistically higher than your typical ₹{mean_amt:,.2f} average payment "
                        "(informational only, not fraud)."
                    ),
                    "created_at": r["created_at"].isoformat(),
                }
            )

    remaining_budget = round(monthly_budget - monthly_spending, 2) if monthly_budget is not None else None
    util_pct = (
        round((monthly_spending / monthly_budget) * 100.0, 1)
        if monthly_budget and monthly_budget > 0
        else None
    )

    return {
        "wallet_balance": round(wallet_balance, 2),
        "total_spending": total_spending,
        "monthly_spending": round(monthly_spending, 2),
        "previous_month_spending": round(prev_month_spending, 2),
        "mom_change_pct": mom_change_pct,
        "weekly_spending": round(weekly_spending, 2),
        "transaction_count": tx_count,
        "average_transaction_amount": avg_tx,
        "highest_spending_category": highest_cat,
        "monthly_budget": monthly_budget,
        "remaining_budget": remaining_budget,
        "budget_utilization_pct": util_pct,
        "category_breakdown": cat_breakdown,
        "daily_trend": daily_trend,
        "monthly_trend": monthly_trend,
        "unusual_indicators": unusual,
    }


def get_merchant_business_analytics(
    db: Session,
    merchant: MerchantProfile,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> Dict[str, Any]:
    """Compute merchant revenue, repeat buyers, offer performance, and segment summaries from own records."""
    rows = db.execute(
        select(
            Transaction.id,
            Transaction.reference_code,
            Transaction.customer_id,
            Transaction.category,
            Transaction.amount,
            Transaction.created_at,
        )
        .where(
            Transaction.merchant_id == merchant.id,
            Transaction.transaction_type == "MERCHANT_PAYMENT",
            Transaction.status == "COMPLETED",
        )
        .order_by(Transaction.created_at.desc())
    ).all()

    offers = db.scalars(select(Offer).where(Offer.merchant_id == merchant.id)).all()
    today = date.today()
    active_offers = [o for o in offers if o.is_active and o.expiry_date >= today]

    offer_perf = []
    total_redemptions = 0
    for off in offers:
        red_cnt = db.scalars(select(Redemption).where(Redemption.offer_id == off.id)).all()
        cnt = len(red_cnt)
        total_redemptions += cnt
        offer_perf.append(
            {
                "offer_id": off.id,
                "title": off.title,
                "category": off.category,
                "discount_percentage": float(off.discount_percentage),
                "is_active": bool(off.is_active and off.expiry_date >= today),
                "expiry_date": off.expiry_date.isoformat(),
                "redemption_count": cnt,
            }
        )

    if not rows:
        return {
            "merchant_id": merchant.id,
            "business_name": merchant.business_name,
            "total_revenue": 0.0,
            "transaction_count": 0,
            "average_transaction_amount": 0.0,
            "unique_customers": 0,
            "repeat_customers": 0,
            "repeat_rate_pct": 0.0,
            "active_offers_count": len(active_offers),
            "total_offer_redemptions": total_redemptions,
            "daily_revenue": [],
            "monthly_revenue": [],
            "popular_categories": [],
            "offer_performance": offer_perf,
            "customer_segment_summary": [],
            "insights": [
                "No completed customer payments yet. Share your merchant profile or create an introductory offer to attract customers."
            ],
        }

    df = pd.DataFrame(
        rows,
        columns=["id", "reference_code", "customer_id", "category", "amount", "created_at"],
    )
    df["amount"] = df["amount"].astype(float)
    df["created_at"] = pd.to_datetime(df["created_at"], utc=True)
    df["tx_date"] = df["created_at"].dt.date
    df["month_key"] = df["created_at"].dt.strftime("%Y-%m")

    if start_date:
        df = df[df["tx_date"] >= start_date]
    if end_date:
        df = df[df["tx_date"] <= end_date]

    if df.empty:
        return {
            "merchant_id": merchant.id,
            "business_name": merchant.business_name,
            "total_revenue": 0.0,
            "transaction_count": 0,
            "average_transaction_amount": 0.0,
            "unique_customers": 0,
            "repeat_customers": 0,
            "repeat_rate_pct": 0.0,
            "active_offers_count": len(active_offers),
            "total_offer_redemptions": total_redemptions,
            "daily_revenue": [],
            "monthly_revenue": [],
            "popular_categories": [],
            "offer_performance": offer_perf,
            "customer_segment_summary": [],
            "insights": ["No completed transactions found in the selected date range."],
        }

    total_rev = round(float(df["amount"].sum()), 2)
    tx_cnt = int(len(df))
    atv = round(float(df["amount"].mean()), 2)

    cust_agg = df.groupby("customer_id", as_index=False).agg(
        visits=("id", "count"),
        spend=("amount", "sum"),
    )
    unique_cust = int(len(cust_agg))
    repeat_cust = int((cust_agg["visits"] >= 2).sum())
    repeat_rate = round((repeat_cust / unique_cust) * 100.0, 1) if unique_cust > 0 else 0.0

    # Merchant-scoped behavioral tiers from customers' transactions at THIS merchant
    def _tier(row):
        if row["visits"] >= 3:
            return "Loyal Repeat Buyers"
        if row["spend"] >= max(atv * 2.0, 2000.0):
            return "High-Ticket Buyers"
        if row["visits"] == 2:
            return "Returning Buyers"
        return "First-Time Buyers"

    cust_agg["segment"] = cust_agg.apply(_tier, axis=1)
    seg_summary = (
        cust_agg.groupby("segment", as_index=False)
        .agg(customers=("customer_id", "count"), revenue=("spend", "sum"))
        .sort_values("revenue", ascending=False)
    )
    segment_list = [
        {
            "segment": str(r["segment"]),
            "customers": int(r["customers"]),
            "revenue": round(float(r["revenue"]), 2),
        }
        for _, r in seg_summary.iterrows()
    ]

    daily_rev = [
        {"date": r["tx_date"].isoformat(), "revenue": round(float(r["amount"]), 2)}
        for _, r in df.groupby("tx_date", as_index=False)["amount"].sum().sort_values("tx_date").iterrows()
    ]
    monthly_rev = [
        {"month": str(r["month_key"]), "revenue": round(float(r["amount"]), 2), "transactions": int(r["cnt"])}
        for _, r in df.groupby("month_key", as_index=False)
        .agg(amount=("amount", "sum"), cnt=("id", "count"))
        .sort_values("month_key")
        .iterrows()
    ]
    pop_cats = [
        {
            "category": str(r["category"]),
            "revenue": round(float(r["amount"]), 2),
            "transactions": int(r["cnt"]),
        }
        for _, r in df.groupby("category", as_index=False)
        .agg(amount=("amount", "sum"), cnt=("id", "count"))
        .sort_values("amount", ascending=False)
        .iterrows()
    ]

    insights = [
        f"Your business generated ₹{total_rev:,.2f} across {tx_cnt} completed payments (avg ticket ₹{atv:,.2f}).",
        (
            f"{repeat_cust} of {unique_cust} customers ({repeat_rate:.1f}%) are returning buyers."
            if unique_cust > 0
            else "No unique customers recorded yet."
        ),
    ]
    if active_offers:
        insights.append(f"You have {len(active_offers)} active promotional offers with {total_redemptions} total redemptions.")
    else:
        insights.append("Consider creating a targeted offer near your ₹{:.0f} average ticket to drive repeat purchases.".format(atv))

    return {
        "merchant_id": merchant.id,
        "business_name": merchant.business_name,
        "total_revenue": total_rev,
        "transaction_count": tx_cnt,
        "average_transaction_amount": atv,
        "unique_customers": unique_cust,
        "repeat_customers": repeat_cust,
        "repeat_rate_pct": repeat_rate,
        "active_offers_count": len(active_offers),
        "total_offer_redemptions": total_redemptions,
        "daily_revenue": daily_rev,
        "monthly_revenue": monthly_rev,
        "popular_categories": pop_cats,
        "offer_performance": offer_perf,
        "customer_segment_summary": segment_list,
        "insights": insights,
    }
