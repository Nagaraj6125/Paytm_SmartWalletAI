"""Gemini AI Assistant service with strict data grounding and deterministic local fallback."""

from __future__ import annotations

from typing import Any, Dict, Tuple

from sqlalchemy.orm import Session

from app.core.config import settings
from app.ml.ml_engine import detect_user_anomalies, run_customer_segmentation
from app.models.user import MerchantProfile, User
from app.services.analytics_service import (
    get_customer_spending_analytics,
    get_merchant_business_analytics,
)
from app.services.offer_service import recommend_offers_for_customer


def _is_gemini_ready() -> bool:
    key = settings.GEMINI_API_KEY.strip()
    return bool(key) and key != "your_api_key_here"


def _customer_fallback(question: str, metrics: Dict[str, Any]) -> str:
    q = question.lower()
    top_cat = metrics.get("highest_spending_category")
    monthly = metrics["monthly_spending"]
    total = metrics["total_spending"]
    budget = metrics.get("monthly_budget")
    rem = metrics.get("remaining_budget")
    util = metrics.get("budget_utilization_pct")
    anomalies = metrics.get("flagged_anomalies_count", 0)
    top_offer = metrics.get("top_recommended_offer")

    if any(k in q for k in ["most", "highest", "where", "top"]):
        if not top_cat:
            return "You haven't recorded any completed merchant payments yet. Once you make payments, I can pinpoint your top spending category."
        cats_str = ", ".join(
            f"{c['category']} (₹{c['total_amount']:,.2f})" for c in metrics.get("category_breakdown", [])[:3]
        )
        return (
            f"Your highest spending category is **{top_cat}**. Across your completed payments, "
            f"your total spend is ₹{total:,.2f} (top breakdown: {cats_str})."
        )

    if any(k in q for k in ["month", "spend this month", "how much did i spend"]):
        return (
            f"This month you have spent **₹{monthly:,.2f}** across {metrics['transaction_count']} completed "
            f"payments, and your simulated Demo Wallet balance is ₹{metrics['wallet_balance']:,.2f}."
        )

    if any(k in q for k in ["budget", "remaining", "limit"]):
        if budget is None:
            return (
                f"You haven't set a monthly budget yet, and your current month's spending is ₹{monthly:,.2f}. "
                "Visit the Budget Manager to set a monthly target."
            )
        return (
            f"Your monthly budget is **₹{budget:,.2f}**. You have spent **₹{monthly:,.2f}** "
            f"({util:.1f}% used), leaving **₹{rem:,.2f}** remaining."
        )

    if any(k in q for k in ["unusual", "anomaly", "flagged", "alert"]):
        if anomalies == 0:
            return (
                "No statistically unusual transactions are currently flagged in your account "
                f"({metrics['transaction_count']} payments reviewed)."
            )
        return (
            f"Isolation Forest flagged **{anomalies}** statistically unusual payment(s) compared with your "
            "typical spending baseline. Note: statistical flags highlight unusual amounts only and do not establish fraud."
        )

    if any(k in q for k in ["offer", "discount", "cashback", "relevant"]):
        if not top_offer:
            return "There are no active merchant offers available right now."
        return (
            f"Your top matched offer is **{top_offer['title']}** at {top_offer['merchant_name']} "
            f"({top_offer['discount_percentage']}% off, score {top_offer['relevance_score']}/100). "
            f"{top_offer['why_recommended']}"
        )

    if any(k in q for k in ["manage", "save", "reduce", "tip"]):
        if top_cat:
            return (
                f"Focus on **{top_cat}**, your largest category, and watch your monthly total (₹{monthly:,.2f}). "
                "Setting a category budget and activating eligible merchant offers can reduce out-of-pocket spend."
            )
        return "Start by setting a monthly budget in the Budget Manager and tracking each merchant payment."

    return (
        f"Wallet summary: Balance is **₹{metrics['wallet_balance']:,.2f}**, this month's spending is "
        f"**₹{monthly:,.2f}** across {metrics['transaction_count']} payments"
        + (f", and your top category is **{top_cat}**." if top_cat else ".")
    )


def _merchant_fallback(question: str, metrics: Dict[str, Any]) -> str:
    q = question.lower()
    rev = metrics["total_revenue"]
    tx_cnt = metrics["transaction_count"]
    atv = metrics["average_transaction_amount"]
    uniq = metrics["unique_customers"]
    rep = metrics["repeat_customers"]
    rep_rate = metrics["repeat_rate_pct"]
    best_offer = metrics.get("best_performing_offer")

    if any(k in q for k in ["revenue", "earn", "sales", "generate"]):
        return (
            f"**{metrics['business_name']}** has generated **₹{rev:,.2f}** in simulated revenue across "
            f"**{tx_cnt} completed payments**, with an average transaction value of **₹{atv:,.2f}**."
        )

    if any(k in q for k in ["returning", "repeat", "loyal"]):
        return (
            f"You have **{rep} repeat customers** out of **{uniq} unique customers** "
            f"({rep_rate:.1f}% repeat buyer rate)."
        )

    if any(k in q for k in ["offer", "best", "promo"]):
        if not best_offer:
            return "You haven't created any offers yet. Visit Offer Management to launch a targeted promotion."
        return (
            f"Your top performing offer is **{best_offer['title']}** with **{best_offer['redemption_count']} "
            f"redemptions** ({best_offer['discount_percentage']}% off)."
        )

    if any(k in q for k in ["segment", "customer", "who"]):
        segs = metrics.get("customer_segment_summary", [])
        if not segs:
            return "Once customers make payments to your business, their segment summary will appear here."
        seg_text = ", ".join(f"{s['segment']} ({s['customers']} buyers, ₹{s['revenue']:,.2f})" for s in segs)
        return f"Your customer breakdown: {seg_text}."

    return (
        f"**{metrics['business_name']}** overview: ₹{rev:,.2f} total revenue, {tx_cnt} transactions, "
        f"{uniq} unique customers ({rep} returning), and {metrics['active_offers_count']} active offers."
    )


def _call_gemini(system_instruction: str, prompt: str) -> str | None:
    if not _is_gemini_ready():
        return None
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.GEMINI_API_KEY.strip())
        model_name = settings.GEMINI_MODEL.strip() or "gemini-2.5-flash"
        resp = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=0.2,
                max_output_tokens=320,
            ),
        )
        text = (resp.text or "").strip()
        return text or None
    except Exception:
        return None


def answer_customer_question(db: Session, customer: User, question: str) -> Tuple[str, str, Dict[str, Any]]:
    analytics = get_customer_spending_analytics(db, customer)
    anomalies = detect_user_anomalies(db, customer)
    recs = recommend_offers_for_customer(db, customer)
    top_offer = (
        {
            "title": recs[0].title,
            "merchant_name": recs[0].merchant_name,
            "discount_percentage": float(recs[0].discount_percentage),
            "relevance_score": recs[0].relevance_score,
            "why_recommended": recs[0].why_recommended,
        }
        if recs
        else None
    )

    grounded = {
        "wallet_balance": analytics["wallet_balance"],
        "total_spending": analytics["total_spending"],
        "monthly_spending": analytics["monthly_spending"],
        "weekly_spending": analytics["weekly_spending"],
        "transaction_count": analytics["transaction_count"],
        "average_transaction_amount": analytics["average_transaction_amount"],
        "highest_spending_category": analytics["highest_spending_category"],
        "monthly_budget": analytics["monthly_budget"],
        "remaining_budget": analytics["remaining_budget"],
        "budget_utilization_pct": analytics["budget_utilization_pct"],
        "category_breakdown": analytics["category_breakdown"],
        "flagged_anomalies_count": len(anomalies.get("flagged_transactions", [])),
        "top_recommended_offer": top_offer,
    }

    sys_prompt = (
        "You are SmartWallet AI, a personal wallet analytics assistant in an independent hackathon prototype. "
        "Cite ONLY numbers present in the Verified Metrics JSON. NEVER invent amounts, transactions, or "
        "other users' data. Do not provide investment or lending advice. Use ₹ INR formatting and be concise."
    )
    prompt = f"Verified Metrics:\n{grounded}\n\nCustomer Question: {question}"
    gemini_text = _call_gemini(sys_prompt, prompt)
    if gemini_text:
        return gemini_text, f"Gemini ({settings.GEMINI_MODEL})", grounded
    return _customer_fallback(question, grounded), "Local Deterministic Fallback", grounded


def answer_merchant_question(
    db: Session,
    merchant: MerchantProfile,
    user: User,
    question: str,
) -> Tuple[str, str, Dict[str, Any]]:
    analytics = get_merchant_business_analytics(db, merchant)
    seg_info = run_customer_segmentation(db, user)

    offers_sorted = sorted(
        analytics.get("offer_performance", []),
        key=lambda o: o["redemption_count"],
        reverse=True,
    )
    best_offer = offers_sorted[0] if offers_sorted else None

    grounded = {
        "business_name": analytics["business_name"],
        "total_revenue": analytics["total_revenue"],
        "transaction_count": analytics["transaction_count"],
        "average_transaction_amount": analytics["average_transaction_amount"],
        "unique_customers": analytics["unique_customers"],
        "repeat_customers": analytics["repeat_customers"],
        "repeat_rate_pct": analytics["repeat_rate_pct"],
        "active_offers_count": analytics["active_offers_count"],
        "total_offer_redemptions": analytics["total_offer_redemptions"],
        "best_performing_offer": best_offer,
        "customer_segment_summary": analytics["customer_segment_summary"],
        "platform_ml_status": seg_info["status"],
    }

    sys_prompt = (
        "You are SmartWallet AI Merchant Advisor. Cite ONLY verified metrics belonging to this merchant. "
        "NEVER fabricate revenue or customer data. Use ₹ INR formatting and keep answers concise."
    )
    prompt = f"Verified Merchant Metrics:\n{grounded}\n\nMerchant Question: {question}"
    gemini_text = _call_gemini(sys_prompt, prompt)
    if gemini_text:
        return gemini_text, f"Gemini ({settings.GEMINI_MODEL})", grounded
    return _merchant_fallback(question, grounded), "Local Deterministic Fallback", grounded
