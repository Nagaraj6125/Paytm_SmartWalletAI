"""End-to-end tests for Flip-the-Menu Reverse Auctions & Crowd-Drop Pricing."""

from __future__ import annotations

from decimal import Decimal


def _customer(client, name: str, balance: float = 1000.0):
    r = client.post(
        "/api/v1/profiles/customer",
        json={"full_name": name, "initial_balance": balance, "preferred_category": "Food"},
    )
    assert r.status_code == 201, r.text
    return r.json()


def _merchant(client, owner: str, business: str, category: str = "Food"):
    r = client.post(
        "/api/v1/profiles/merchant",
        json={"owner_name": owner, "business_name": business, "business_category": category},
    )
    assert r.status_code == 201, r.text
    return r.json()


def test_reverse_auction_flow(client):
    c = _customer(client, "Riya", 500)
    m = _merchant(client, "Rohan", "Bite Cafe", "Food")

    # Customer broadcasts Rs 120 budget
    d = client.post(
        "/api/v1/live/customer/demands",
        headers={"X-Profile-Id": c["id"]},
        json={
            "category": "Food",
            "budget_amount": 120,
            "craving_note": "Lunch wrap under 120",
            "radius_km": 1.0,
            "duration_minutes": 30,
        },
    )
    assert d.status_code == 201, d.text
    demand_id = d.json()["id"]

    # Over-budget bid rejected
    bad_bid = client.post(
        f"/api/v1/live/merchant/demands/{demand_id}/bid",
        headers={"X-Profile-Id": m["id"]},
        json={"offer_title": "Expensive Combo", "bid_price": 150, "slots_available": 3, "pickup_minutes": 15},
    )
    assert bad_bid.status_code == 400

    # Valid competing bid
    bid = client.post(
        f"/api/v1/live/merchant/demands/{demand_id}/bid",
        headers={"X-Profile-Id": m["id"]},
        json={
            "offer_title": "Wrap + Cold Coffee",
            "bid_price": 115,
            "original_price": 180,
            "slots_available": 5,
            "pickup_minutes": 12,
        },
    )
    assert bid.status_code == 201, bid.text
    assert Decimal(str(bid.json()["savings_amount"])) == Decimal("65.00")
    bid_id = bid.json()["id"]

    # Customer accepts and pays
    acc = client.post(
        f"/api/v1/live/customer/demands/{demand_id}/bids/{bid_id}/accept",
        headers={"X-Profile-Id": c["id"]},
    )
    assert acc.status_code == 200, acc.text
    assert Decimal(str(acc.json()["closing_balance"])) == Decimal("385.00")

    # Merchant stats reflect the auction win
    m_hub = client.get("/api/v1/live/merchant/hub", headers={"X-Profile-Id": m["id"]}).json()
    assert m_hub["auction_board"]["my_accepted_bids"] == 1


def test_crowd_drop_retroactive_cashback_ladder(client):
    c1 = _customer(client, "Aarav", 1000)
    c2 = _customer(client, "Diya", 1000)
    c3 = _customer(client, "Kabir", 1000)
    m = _merchant(client, "Owner", "Brew Hub", "Food")

    camp = client.post(
        "/api/v1/live/merchant/crowd-drop",
        headers={"X-Profile-Id": m["id"]},
        json={
            "title": "Squad Coffee Drop",
            "min_spend_amount": 100,
            "window_minutes": 15,
            "tier1_count": 2,
            "tier1_cashback": 15,
            "tier2_count": 3,
            "tier2_cashback": 25,
            "tier3_count": 5,
            "tier3_cashback": 40,
        },
    )
    assert camp.status_code == 201, camp.text
    camp_id = camp.json()["id"]

    # Customer 1 starts session (pays Rs 200, level 0 -> Rs 0 back yet)
    s1 = client.post(
        f"/api/v1/live/customer/crowd-drop/{camp_id}/start",
        headers={"X-Profile-Id": c1["id"]},
        json={"amount": 200},
    )
    assert s1.status_code == 201, s1.text
    join_code = s1.json()["session"]["join_code"]
    assert s1.json()["session"]["current_level"] == 0

    # Customer 2 joins -> LEVEL 1 unlocked! BOTH get Rs 15 back!
    s2 = client.post(
        "/api/v1/live/customer/crowd-drop/join",
        headers={"X-Profile-Id": c2["id"]},
        json={"join_code": join_code, "amount": 200},
    )
    assert s2.status_code == 200, s2.text
    assert s2.json()["leveled_up"] is True
    assert s2.json()["session"]["current_level"] == 1
    assert s2.json()["all_participants_rewarded"] == 2

    # Customer 3 joins -> LEVEL 2 unlocked! ALL 3 reach Rs 25 EXACT cashback!
    s3 = client.post(
        "/api/v1/live/customer/crowd-drop/join",
        headers={"X-Profile-Id": c3["id"]},
        json={"join_code": join_code, "amount": 200},
    )
    assert s3.status_code == 200, s3.text
    assert s3.json()["leveled_up"] is True
    assert s3.json()["session"]["current_level"] == 2
    assert s3.json()["all_participants_rewarded"] == 3

    # Verify exact final balances: 1000 - 200 + 25 = 825.00 for ALL 3 friends (zero double payout!)
    for cust in (c1, c2, c3):
        w = client.get("/api/v1/wallets/me", headers={"X-Profile-Id": cust["id"]}).json()
        assert Decimal(str(w["balance"])) == Decimal("825.00")
