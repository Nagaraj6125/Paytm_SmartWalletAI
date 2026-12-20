"""Tests for analytics, privacy isolation, budgets, offers, ML insufficient-data vs trained state, and Gemini fallback."""

from __future__ import annotations

from datetime import date, timedelta

from tests.conftest import create_test_profile


def test_analytics_budgets_offers_and_privacy_isolation(client):
    cust1 = create_test_profile(client, full_name="User One", role="customer")
    cust2 = create_test_profile(client, full_name="User Two", role="customer")
    merch = create_test_profile(
        client,
        full_name="Merchant One",
        role="merchant",
        business_name="FreshBasket",
        business_category="Grocery",
    )

    h1 = cust1["headers"]
    h2 = cust2["headers"]
    hm = merch["headers"]

    merchant_id = client.get("/api/v1/merchants/directory", headers=h1).json()[0]["merchant_id"]

    # User 1 tops up and spends ₹850; User 2 spends nothing
    client.post("/api/v1/wallets/topup", json={"amount": "2000.00", "idempotency_key": "u1-top-1"}, headers=h1)
    client.post(
        "/api/v1/transactions/pay",
        json={"merchant_id": merchant_id, "amount": "500.00", "idempotency_key": "u1-pay-1"},
        headers=h1,
    )
    client.post(
        "/api/v1/transactions/pay",
        json={"merchant_id": merchant_id, "amount": "350.00", "idempotency_key": "u1-pay-2"},
        headers=h1,
    )

    # Privacy isolation: User 2 sees 0 transactions and 0 spending
    a1 = client.get("/api/v1/analytics/customer", headers=h1).json()
    a2 = client.get("/api/v1/analytics/customer", headers=h2).json()
    assert a1["total_spending"] == 850.0
    assert a1["transaction_count"] == 2
    assert a2["total_spending"] == 0.0
    assert a2["transaction_count"] == 0

    # Budget persistence and utilization calculation
    month_key = date.today().strftime("%Y-%m")
    b_resp = client.put(
        "/api/v1/budgets",
        json={"month_key": month_key, "category": "ALL", "budget_amount": "1000.00", "warning_threshold_pct": 80},
        headers=h1,
    )
    assert b_resp.status_code == 200
    b_data = b_resp.json()
    assert b_data["utilization_pct"] == 85.0
    assert b_data["status_label"] == "Approaching Limit"

    # Merchant creates active offer & inactive offer
    future_exp = (date.today() + timedelta(days=15)).isoformat()
    off1 = client.post(
        "/api/v1/offers/merchant",
        json={
            "title": "15% Grocery Cashback",
            "category": "Grocery",
            "discount_percentage": "15",
            "min_transaction_amount": "400",
            "expiry_date": future_exp,
        },
        headers=hm,
    ).json()
    off2 = client.post(
        "/api/v1/offers/merchant",
        json={
            "title": "Deactivated Promo",
            "category": "Grocery",
            "discount_percentage": "20",
            "min_transaction_amount": "0",
            "expiry_date": future_exp,
        },
        headers=hm,
    ).json()
    client.patch(f"/api/v1/offers/merchant/{off2['id']}", json={"is_active": False}, headers=hm)

    # User 1 sees only active offer, redeems it once, duplicate redemption rejected
    recs1 = client.get("/api/v1/offers/recommended", headers=h1).json()
    assert len(recs1) == 1
    assert recs1[0]["id"] == off1["id"]
    assert recs1[0]["eligible_now"] is True

    # User 2 hasn't met ₹400 min spend at FreshBasket -> redemption rejected
    assert client.post(f"/api/v1/redemptions/{off1['id']}", headers=h2).status_code == 400

    # User 1 qualifies & redeems once
    assert client.post(f"/api/v1/redemptions/{off1['id']}", headers=h1).status_code == 201
    assert client.post(f"/api/v1/redemptions/{off1['id']}", headers=h1).status_code == 409

    # Merchant analytics reflect repeat customer & redemption
    ma = client.get("/api/v1/analytics/merchant", headers=hm).json()
    assert ma["total_revenue"] == 850.0
    assert ma["unique_customers"] == 1
    assert ma["repeat_customers"] == 1
    assert ma["total_offer_redemptions"] == 1

    # AI fallback without Gemini key
    ai_c = client.post("/api/v1/ai/customer/ask", json={"question": "Where did I spend the most?"}, headers=h1).json()
    assert "Fallback" in ai_c["engine"]
    assert "Grocery" in ai_c["answer"]

    ai_m = client.post(
        "/api/v1/ai/merchant/ask", json={"question": "How much revenue did my business generate?"}, headers=hm
    ).json()
    assert "Fallback" in ai_m["engine"]
    assert "850" in ai_m["answer"]


def test_ml_insufficient_data_then_trains_when_data_sufficient(client):
    merch = create_test_profile(
        client,
        full_name="ML Merchant",
        role="merchant",
        business_name="ML Mart",
        business_category="Shopping",
    )
    hm = merch["headers"]

    # With 0 transactions, ML must honestly report insufficient_data
    seg0 = client.get("/api/v1/ml/segmentation", headers=hm).json()
    anom0 = client.get("/api/v1/ml/anomalies", headers=hm).json()
    assert seg0["status"] == "insufficient_data"
    assert anom0["status"] == "insufficient_data"

    # Create 6 diverse customers & generate 18 transactions
    last_headers = None
    for i in range(6):
        c_prof = create_test_profile(client, full_name=f"ML User {i}", role="customer")
        ch = c_prof["headers"]
        last_headers = ch
        m_id = client.get("/api/v1/merchants/directory", headers=ch).json()[0]["merchant_id"]
        client.post("/api/v1/wallets/topup", json={"amount": "20000.00", "idempotency_key": f"ml-top-{i}"}, headers=ch)
        for j in range(3):
            amt = str(200 * (i + 1) + (2500 if (i == 5 and j == 2) else 50 * j))
            cat = "Shopping" if i % 2 == 0 else "Food"
            client.post(
                "/api/v1/transactions/pay",
                json={
                    "merchant_id": m_id,
                    "amount": amt,
                    "category": cat,
                    "idempotency_key": f"ml-pay-{i}-{j}",
                },
                headers=ch,
            )

    seg1 = client.get("/api/v1/ml/segmentation?retrain=true", headers=last_headers).json()
    anom1 = client.get("/api/v1/ml/anomalies?retrain=true", headers=last_headers).json()
    assert seg1["status"] == "trained"
    assert len(seg1["clusters"]) >= 2
    assert seg1["your_segment"]["status"] == "assigned"
    assert anom1["status"] == "trained"
