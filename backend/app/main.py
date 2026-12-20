"""FastAPI application entry point for Paytm SmartWallet AI."""

from __future__ import annotations

from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError

from app import models as _models  # noqa: F401 - register all ORM tables
from app.api import (
    ai_assistant,
    analytics,
    budgets,
    customers,
    growth,
    live_market,
    machine_learning,
    merchants,
    offers,
    profiles,
    redemptions,
    transactions,
    users,
    wallets,
)
from app.core.config import settings
from app.database.session import Base, engine

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Safely ensure new growth tables exist without altering existing data.
    try:
        Base.metadata.create_all(bind=engine)
    except Exception as exc:  # pragma: no cover
        logging.getLogger("smartwallet.db").warning("Table creation check skipped: %s", exc)
    yield


app = FastAPI(
    title="Paytm SmartWallet AI API",
    description=(
        "Independent Hackathon Prototype — AI-Powered Wallet Intelligence & Merchant Growth Platform. "
        "All wallet balances and payments are simulated."
    ),
    version="2.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(OperationalError)
def sqlalchemy_operational_error_handler(_request: Request, exc: OperationalError):
    logging.getLogger("smartwallet.db").error("Database connection failed: %s", exc)
    return JSONResponse(
        status_code=503,
        content={
            "detail": (
                "Database connection failed. If PostgreSQL is not running on port 5432, "
                "set DATABASE_URL=sqlite:///./smartwallet.db in backend/.env and restart the backend."
            )
        },
    )

for router_module in (
    profiles,
    users,
    customers,
    merchants,
    wallets,
    transactions,
    analytics,
    budgets,
    offers,
    redemptions,
    growth,
    live_market,
    machine_learning,
    ai_assistant,
):
    app.include_router(router_module.router, prefix=settings.API_V1_PREFIX)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "gemini_configured": bool(settings.GEMINI_API_KEY.strip()),
    }
