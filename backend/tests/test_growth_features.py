"""End-to-end tests for SmartWallet AI's 5 unique growth & intelligence features."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal


def _make_customer(client, name: str, balance: float = 2000.0):
    r = client.post(
        "/api/v1/profiles/customer",
        json={"full_name": name, "initial_balance": balance, "preferred_category": "Food"},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _make_merchant(client, owner: str, business: str, category: str):
    r = client.post(
        "/api/v1/profiles/merchant",
        json={
            "owner_name": owner,
            "business_name": business,
            "business_category": category,
        },
    )
    assert r.status_code == 201, r.text
    return r.json()


def _merchant_id_for(client, merchant_profile):
    r = client.get("/api/v1/merchants/profile", headers={"X-Profile-Id": merchant_profile["id"]})
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_pass_the_treat_and_neighborhood_combo_flow(client):
    c1 = _make_customer(client, "Aarav", 2000)
    c2 = _make_customer(client, "Diya", 2000)
    m_food = _make_merchant(client, "Chef", "SpiceRoute Cafe", "Food")
    m_coffee = _make_merchant(client, "Barista", "FreshBrew Coffee", "Entertainment")
    m_food_id = _merchant_id_for(client, m_food)
    m_coffee_id = _merchant_id_for(client, m_coffee)

    # Link explicit Neighborhood Combo: SpiceRoute -> FreshBrew
    combo_res = client.post(
        "/api/v1/growth/merchant/combos",
        headers={"X-Profile-Id": m_food["id"]},
        json={
            "partner_merchant_id": m_coffee_id,
            "title": "₹35 off FreshBrew after meal",
            "discount_amount": 35,
            "min_partner_spend": 100,
            "valid_hours": 3,
        },
    )
    assert combo_res.status_code == 201, combo_res.text

    # Aarav pays SpiceRoute ₹300 -> unlocks Treat coupon + FreshBrew Combo Pass
    pay1 = client.post(
        "/api/v1/transactions/pay",
        headers={"X-Profile-Id": c1["id"]},
        json={
            "merchant_id": m_food_id,
            "amount": 300,
            "category": "Food",
            "idempotency_key": "treat-pay-0001",
        },
    )
    assert pay1.status_code == 201, pay1.text
    rewards = pay1.json()["unlocked_rewards"]
    assert rewards is not None
    treat_code = rewards["referral_coupon"]["code"]
    combo_code = rewards["combo_pass"]["pass_code"]

    # Anti-self-referral check: Aarav cannot redeem his own Treat code
    self_try = client.post(
        "/api/v1/transactions/pay",
        headers={"X-Profile-Id": c1["id"]},
        json={
            "merchant_id": m_food_id,
            "amount": 200,
            "category": "Food",
            "idempotency_key": "treat-self-0001",
            "reward_code": treat_code,
        },
    )
    assert self_try.status_code == 400

    # Diya pays SpiceRoute ₹250 using Aarav's Treat code -> BOTH earn cashback!
    pay2 = client.post(
        "/api/v1/transactions/pay",
        headers={"X-Profile-Id": c2["id"]},
        json={
            "merchant_id": m_food_id,
            "amount": 250,
            "category": "Food",
            "idempotency_key": "treat-friend-0001",
            "reward_code": treat_code,
        },
    )
    assert pay2.status_code == 201, pay2.text
    assert Decimal(str(pay2.json()["unlocked_rewards"]["discount_credited"])) == Decimal("40.00")

    # Diya balance: 2000 - 250 + 40 = 1790
    w2 = client.get("/api/v1/wallets/me", headers={"X-Profile-Id": c2["id"]}).json()
    assert Decimal(str(w2["balance"])) == Decimal("1790.00")

    # Aarav balance: 2000 - 300 + 25 = 1725
    w1 = client.get("/api/v1/wallets/me", headers={"X-Profile-Id": c1["id"]}).json()
    assert Decimal(str(w1["balance"])) == Decimal("1725.00")

    # Aarav redeems Neighborhood Combo at FreshBrew
    pay_combo = client.post(
        "/api/v1/transactions/pay",
        headers={"X-Profile-Id": c1["id"]},
        json={
            "merchant_id": m_coffee_id,
            "amount": 150,
            "category": "Entertainment",
            "idempotency_key": "combo-redeem-0001",
            "reward_code": combo_code,
        },
    )
    assert pay_combo.status_code == 201, pay_combo.text
    assert Decimal(str(pay_combo.json()["unlocked_rewards"]["discount_credited"])) == Decimal("35.00")

    # Merchant growth stats reflect 1 new customer acquired & ₹250 referral revenue
    m_hub = client.get("/api/v1/growth/merchant/hub", headers={"X-Profile-Id": m_food["id"]}).json()
    assert m_hub["settings"]["new_customers_acquired"] == 1
    assert Decimal(str(m_hub["settings"]["total_referral_revenue"])) == Decimal("250.00")


def test_dead_hour_flash_offer_and_cap(client):
    c1 = _make_customer(client, "Kabir", 1000)
    c2 = _make_customer(client, "Meera", 1000)
    m = _make_merchant(client, "Owner", "Chai Junction", "Food")

    fl = client.post(
        "/api/v1/growth/merchant/flash",
        headers={"X-Profile-Id": m["id"]},
        json={
            "title": "Afternoon Chai Flash",
            "discount_amount": 30,
            "min_spend_amount": 80,
            "start_hour": 14,
            "end_hour": 17,
            "max_claims": 1,
            "target_segment": "Food & Grocery Regulars",
        },
    )
    assert fl.status_code == 201, fl.text
    flash_id = fl.json()["id"]

    # First customer claims slot
    cl1 = client.post(f"/api/v1/growth/customer/flash/{flash_id}/claim", headers={"X-Profile-Id": c1["id"]})
    assert cl1.status_code == 200, cl1.text
    assert cl1.json()["claim_code"].startswith("FLASH-")

    # Second customer blocked because max_claims=1
    cl2 = client.post(f"/api/v1/growth/customer/flash/{flash_id}/claim", headers={"X-Profile-Id": c2["id"]})
    assert cl2.status_code == 400


def test_safe_to_spend_and_silent_drain_watchdog(client):
    c = _make_customer(client, "Nagaraj", 5000)
    today_day = min(28, datetime.now().day + 1)

    # Add a bill with a silent price hike due soon + an unused sub
    b1 = client.post(
        "/api/v1/growth/customer/bills",
        headers={"X-Profile-Id": c["id"]},
        json={
            "name": "Music Stream",
            "category": "Entertainment",
            "amount": 149,
            "previous_amount": 119,
            "billing_day": today_day,
            "is_unused_flagged": False,
        },
    )
    assert b1.status_code == 201, b1.text

    b2 = client.post(
        "/api/v1/growth/customer/bills",
        headers={"X-Profile-Id": c["id"]},
        json={
            "name": "Old Gym Plan",
            "category": "Utilities",
            "amount": 800,
            "billing_day": today_day,
            "is_unused_flagged": True,
        },
    )
    assert b2.status_code == 201, b2.text

    wd = client.get("/api/v1/growth/customer/watchdog", headers={"X-Profile-Id": c["id"]})
    assert wd.status_code == 200, wd.text
    data = wd.json()

    alert_types = {a["alert_type"] for a in data["alerts"]}
    assert "PRICE_HIKE" in alert_types
    assert "RENEWAL_SOON" in alert_types
    assert "UNUSED_SUB" in alert_types
    # Savings = ₹30 hike + ₹800 unused = ₹830
    assert Decimal(str(data["potential_monthly_savings"])) == Decimal("830.00")
    assert Decimal(str(data["safe_to_spend"]["safe_daily_spend"])) > Decimal("0.00")



def test_pre_pin_smart_intercept_and_alternatives(client):
    c = _make_customer(client, "Meera", 300)
    m_exp = _make_merchant(client, "Owner1", "Fancy Bistro", "Food")
    m_alt = _make_merchant(client, "Owner2", "Campus Chai", "Food")
    m_exp_id = _merchant_id_for(client, m_exp)

    # Campus Chai launches a cheaper Flash Offer
    fl = client.post(
        "/api/v1/growth/merchant/flash",
        headers={"X-Profile-Id": m_alt["id"]},
        json={
            "title": "Budget Chai Combo",
            "discount_amount": 30,
            "min_spend_amount": 80,
            "start_hour": 12,
            "end_hour": 16,
            "max_claims": 10,
        },
    )
    assert fl.status_code == 201, fl.text

    # Customer tries paying Rs 250 at Fancy Bistro (over daily Safe-to-Spend for Rs 300 balance!)
    res = client.get(
        "/api/v1/growth/customer/intercept-check",
        headers={"X-Profile-Id": c["id"]},
        params={"amount": 250, "category": "Food", "merchant_id": m_exp_id},
    )
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["is_over_daily_safe"] is True
    assert data["status"] == "OVER_DAILY_LIMIT"
    assert len(data["alternatives"]) == 1
    assert data["alternatives"][0]["merchant_name"] == "Campus Chai"
    assert Decimal(str(data["alternatives"][0]["estimated_savings"])) == Decimal("170.00")
