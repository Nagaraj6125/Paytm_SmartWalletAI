"""Isolated pytest fixtures for profile-based FastAPI integration and accounting tests."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.database.session import Base, get_db
from app.main import app


@pytest.fixture()
def db_session_factory(tmp_path):
    db_file = tmp_path / "test_smartwallet.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False, "timeout": 30},
        future=True,
    )

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON;")
        cur.execute("PRAGMA busy_timeout=30000;")
        cur.close()

    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    yield TestingSessionLocal, engine
    engine.dispose()


@pytest.fixture()
def client(db_session_factory, monkeypatch):
    TestingSessionLocal, _ = db_session_factory
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def create_test_profile(
    client: TestClient,
    *,
    full_name: str,
    role: str = "customer",
    initial_balance: str = "0.00",
    monthly_budget: str | None = None,
    business_name: str | None = None,
    business_category: str = "Food",
) -> dict:
    """Create a Customer or Merchant profile directly via /api/v1/profiles/*."""
    if role == "customer":
        payload = {
            "full_name": full_name,
            "preferred_category": "Food",
            "initial_balance": initial_balance,
        }
        if monthly_budget is not None:
            payload["monthly_budget"] = monthly_budget
        resp = client.post("/api/v1/profiles/customer", json=payload)
    else:
        resp = client.post(
            "/api/v1/profiles/merchant",
            json={
                "owner_name": full_name,
                "business_name": business_name or f"{full_name} Store",
                "business_category": business_category,
            },
        )
    assert resp.status_code == 201, resp.text
    profile = resp.json()
    return {
        "id": profile["id"],
        "profile": profile,
        "headers": {"X-Profile-Id": profile["id"]},
    }
