"""Tests for wallet creation, top-up, payments, insufficient funds, idempotency, concurrency, and ledger integrity."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

from sqlalchemy import select

from app.models.wallet import WalletLedger
from tests.conftest import create_test_profile


def test_wallet_topup_payment_idempotency_and_ledger_consistency(client, db_session_factory):
    SessionLocal, _ = db_session_factory
    cust = create_test_profile(client, full_name="Dev Customer", role="customer")
    merch = create_test_profile(
        client,
        full_name="Cafe Owner",
        role="merchant",
        business_name="BeanCraft Cafe",
        business_category="Food",
    )

    c_hdr = cust["headers"]
    m_hdr = merch["headers"]

    # New customer wallet starts at 0.00
    w0 = client.get("/api/v1/wallets/me", headers=c_hdr).json()
    assert Decimal(str(w0["balance"])) == Decimal("0.00")

    # Get merchant directory ID
    m_list = client.get("/api/v1/merchants/directory", headers=c_hdr).json()
    assert len(m_list) == 1
    merchant_id = m_list[0]["merchant_id"]

    # Payment before top-up fails with insufficient balance and leaves balance unchanged
    fail_pay = client.post(
        "/api/v1/transactions/pay",
        json={"merchant_id": merchant_id, "amount": "250.00", "idempotency_key": "pay-insufficient-001"},
        headers=c_hdr,
    )
    assert fail_pay.status_code == 400
    assert Decimal(str(client.get("/api/v1/wallets/me", headers=c_hdr).json()["balance"])) == Decimal("0.00")

    # Top-up with idempotency key (duplicate replay must NOT double-credit)
    topup_payload = {"amount": "1500.00", "idempotency_key": "topup-unique-001"}
    r1 = client.post("/api/v1/wallets/topup", json=topup_payload, headers=c_hdr)
    r2 = client.post("/api/v1/wallets/topup", json=topup_payload, headers=c_hdr)
    assert r1.status_code == 201
    assert r2.status_code == 201
    assert r2.json()["idempotent_replay"] is True
    assert Decimal(str(client.get("/api/v1/wallets/me", headers=c_hdr).json()["balance"])) == Decimal("1500.00")

    # Payment to merchant updates customer balance AND merchant revenue atomically
    pay_payload = {"merchant_id": merchant_id, "amount": "450.50", "idempotency_key": "pay-unique-001"}
    p1 = client.post("/api/v1/transactions/pay", json=pay_payload, headers=c_hdr)
    p2 = client.post("/api/v1/transactions/pay", json=pay_payload, headers=c_hdr)
    assert p1.status_code == 201
    assert p2.json()["idempotent_replay"] is True

    w_after = client.get("/api/v1/wallets/me", headers=c_hdr).json()
    assert Decimal(str(w_after["balance"])) == Decimal("1049.50")

    # Merchant analytics reflect exact payment
    m_analytics = client.get("/api/v1/analytics/merchant", headers=m_hdr).json()
    assert m_analytics["total_revenue"] == 450.50
    assert m_analytics["transaction_count"] == 1
    assert m_analytics["unique_customers"] == 1

    # Ledger consistency: SUM(CREDIT) - SUM(DEBIT) == wallet balance
    with SessionLocal() as db:
        entries = db.scalars(select(WalletLedger)).all()
        credits = sum(Decimal(e.amount) for e in entries if e.entry_type == "CREDIT")
        debits = sum(Decimal(e.amount) for e in entries if e.entry_type == "DEBIT")
        assert (credits - debits) == Decimal("1049.50")


def test_concurrent_payments_cannot_overdraw_wallet(client):
    cust = create_test_profile(client, full_name="Concurrent User", role="customer")
    create_test_profile(
        client,
        full_name="Fast Mart",
        role="merchant",
        business_name="FastMart",
        business_category="Grocery",
    )
    c_hdr = cust["headers"]
    merchant_id = client.get("/api/v1/merchants/directory", headers=c_hdr).json()[0]["merchant_id"]

    client.post(
        "/api/v1/wallets/topup",
        json={"amount": "1000.00", "idempotency_key": "conc-topup-001"},
        headers=c_hdr,
    )

    def attempt_pay(idx: int) -> int:
        resp = client.post(
            "/api/v1/transactions/pay",
            json={
                "merchant_id": merchant_id,
                "amount": "400.00",
                "idempotency_key": f"conc-pay-{idx}",
            },
            headers=c_hdr,
        )
        return resp.status_code

    with ThreadPoolExecutor(max_workers=5) as pool:
        statuses = list(pool.map(attempt_pay, range(5)))

    # With ₹1,000 balance and ₹400 each, at most 2 can succeed; remaining must fail cleanly
    assert statuses.count(201) == 2
    assert statuses.count(400) == 3

    final_bal = Decimal(str(client.get("/api/v1/wallets/me", headers=c_hdr).json()["balance"]))
    assert final_bal == Decimal("200.00")
