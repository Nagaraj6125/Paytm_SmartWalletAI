"""Tests for direct profile creation (no login/OTP), custom balance/spendings, and role isolation."""

from __future__ import annotations

from decimal import Decimal

from tests.conftest import create_test_profile


def test_profile_creation_custom_balance_budget_and_self_spending(client):
    # Unauthenticated / no profile selected must fail cleanly
    assert client.get("/api/v1/wallets/me").status_code == 401

    # Create customer with custom opening balance & monthly budget
    cust = create_test_profile(
        client,
        full_name="Aarav Sharma",
        role="customer",
        initial_balance="2500.00",
        monthly_budget="1500.00",
    )
    hdr = cust["headers"]
    assert Decimal(str(cust["profile"]["wallet_balance"])) == Decimal("2500.00")

    # Log self-entered spending without requiring a merchant profile
    spend_resp = client.post(
        "/api/v1/transactions/pay",
        json={
            "amount": "450.00",
            "category": "Food",
            "description": "Chai and Lunch",
            "idempotency_key": "self-spend-001",
        },
        headers=hdr,
    )
    assert spend_resp.status_code == 201, spend_resp.text
    receipt = spend_resp.json()
    assert Decimal(str(receipt["closing_balance"])) == Decimal("2050.00")

    # Spending analytics & budgets reflect self-logged spending immediately
    analytics = client.get("/api/v1/analytics/customer", headers=hdr).json()
    assert analytics["wallet_balance"] == 2050.0
    assert analytics["total_spending"] == 450.0
    assert analytics["monthly_budget"] == 1500.0
    assert analytics["budget_utilization_pct"] == 30.0


def test_profile_listing_role_isolation_and_deactivation(client):
    cust = create_test_profile(client, full_name="Priya Nair", role="customer")
    merch = create_test_profile(
        client,
        full_name="Rohan Cafe",
        role="merchant",
        business_name="BrewHouse",
        business_category="Food",
    )

    profiles = client.get("/api/v1/profiles").json()
    assert len(profiles) == 2

    # Role-based access still enforced between Customer and Merchant profiles
    assert client.get("/api/v1/wallets/me", headers=cust["headers"]).status_code == 200
    assert client.get("/api/v1/wallets/me", headers=merch["headers"]).status_code == 403
    assert client.get("/api/v1/analytics/merchant", headers=merch["headers"]).status_code == 200
    assert client.get("/api/v1/analytics/merchant", headers=cust["headers"]).status_code == 403

    # Deactivate customer profile removes it from active list and blocks access
    assert client.post("/api/v1/users/me/deactivate", headers=cust["headers"]).status_code == 200
    assert client.get("/api/v1/wallets/me", headers=cust["headers"]).status_code == 403
    active_ids = {p["id"] for p in client.get("/api/v1/profiles").json()}
    assert cust["id"] not in active_ids
    assert merch["id"] in active_ids
