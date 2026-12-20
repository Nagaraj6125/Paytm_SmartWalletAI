"""Application settings loaded from environment variables."""

from __future__ import annotations

from decimal import Decimal
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(ROOT_DIR / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_ENV: str = "development"
    APP_NAME: str = "Paytm SmartWallet AI"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = "sqlite:///./smartwallet.db"

    JWT_SECRET_KEY: str = "dev-only-insecure-secret-change-in-production-32chars"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    EMAIL_VERIFICATION_EXPIRE_HOURS: int = 24
    EMAIL_OTP_EXPIRE_MINUTES: int = 10
    EMAIL_OTP_MAX_ATTEMPTS: int = 5
    EMAIL_OTP_RESEND_COOLDOWN_SECONDS: int = 60
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30

    FRONTEND_BASE_URL: str = "http://localhost:5173"
    BACKEND_CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    EMAIL_PROVIDER: str = "auto"  # auto | resend | smtp
    RESEND_API_KEY: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    EMAIL_FROM: str = ""

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    MAX_TOPUP_LIMIT: Decimal = Decimal("50000.00")
    MAX_PAYMENT_LIMIT: Decimal = Decimal("100000.00")

    RATE_LIMIT_ENABLED: bool = True
    AUTH_RATE_LIMIT_PER_MINUTE: int = 20

    @field_validator("APP_ENV")
    @classmethod
    def normalize_env(cls, v: str) -> str:
        return v.strip().lower()

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.BACKEND_CORS_ORIGINS.split(",") if o.strip()]

    @property
    def is_development(self) -> bool:
        return self.APP_ENV in {"development", "dev", "local"}

    @property
    def active_email_provider(self) -> str:
        """Return configured email provider ('resend' | 'smtp' | 'none')."""
        pref = self.EMAIL_PROVIDER.strip().lower()
        has_resend = bool(self.RESEND_API_KEY.strip())
        has_smtp = bool(
            self.SMTP_HOST.strip() and self.SMTP_USER.strip() and self.SMTP_PASSWORD.strip()
        )
        if pref == "resend":
            return "resend" if has_resend else "none"
        if pref == "smtp":
            return "smtp" if has_smtp else "none"
        if has_resend:
            return "resend"
        if has_smtp:
            return "smtp"
        return "none"

    @property
    def has_email_delivery(self) -> bool:
        return self.active_email_provider != "none"

    @property
    def effective_email_from(self) -> str:
        """Determine sender address, falling back cleanly for SMTP user when EMAIL_FROM is unset."""
        raw = self.EMAIL_FROM.strip()
        if raw:
            return raw
        if self.active_email_provider == "smtp" and "@" in self.SMTP_USER:
            return self.SMTP_USER.strip()
        return ""

    @property
    def ml_artifacts_dir(self) -> Path:
        path = BACKEND_DIR / "ml_artifacts"
        path.mkdir(parents=True, exist_ok=True)
        return path


settings = Settings()
