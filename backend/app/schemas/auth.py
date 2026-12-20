"""Authentication, registration, verification, and password schemas."""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field, model_validator


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    role: Literal["customer", "merchant"]
    terms_accepted: bool

    # Customer optional onboarding fields
    city: Optional[str] = Field(default=None, max_length=100)
    preferred_category: Optional[str] = Field(default=None, max_length=50)

    # Merchant fields (validated when role == 'merchant')
    business_name: Optional[str] = Field(default=None, max_length=150)
    business_category: Optional[str] = Field(default=None, max_length=50)
    business_description: Optional[str] = Field(default=None, max_length=1000)
    business_address: Optional[str] = Field(default=None, max_length=255)
    contact_phone: Optional[str] = Field(default=None, max_length=30)

    @model_validator(mode="after")
    def validate_registration(self) -> "RegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password must match.")
        if not self.terms_accepted:
            raise ValueError("You must accept the Terms and Conditions to register.")
        if self.role == "merchant":
            if not (self.business_name and self.business_name.strip()):
                raise ValueError("Business name is required for merchant registration.")
            if not (self.business_category and self.business_category.strip()):
                raise ValueError("Business category is required for merchant registration.")
        return self


class RegisterResponse(BaseModel):
    message: str
    email: EmailStr
    role: str
    verification_required: bool = True
    email_sent: bool = False
    verification_mode: str
    provider_message_id: Optional[str] = None
    expires_in_seconds: int = 600
    resend_cooldown_seconds: int = 60


class VerifyEmailRequest(BaseModel):
    email: Optional[EmailStr] = None
    otp: Optional[str] = Field(default=None, min_length=6, max_length=10)
    token: Optional[str] = Field(default=None, min_length=6, max_length=256)

    @model_validator(mode="after")
    def validate_payload(self) -> "VerifyEmailRequest":
        has_otp = bool(self.email and self.otp and self.otp.strip())
        has_token = bool(self.token and self.token.strip())
        if not has_otp and not has_token:
            raise ValueError("Provide your registered email and 6-digit verification OTP.")
        if self.otp is not None:
            cleaned = self.otp.strip()
            if not cleaned.isdigit() or len(cleaned) != 6:
                raise ValueError("Verification OTP must be a 6-digit numeric code.")
        return self


class VerifyEmailResponse(BaseModel):
    message: str
    verified: bool = True
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    expires_in_seconds: Optional[int] = None
    user: Optional["UserSummary"] = None


class ResendVerificationRequest(BaseModel):
    email: EmailStr


class ResendVerificationResponse(BaseModel):
    message: str
    email_sent: bool = False
    verification_mode: str
    provider_message_id: Optional[str] = None
    expires_in_seconds: int = 600
    resend_cooldown_seconds: int = 60


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserSummary(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    role: str
    is_verified: bool
    is_active: bool


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in_seconds: int
    user: UserSummary


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16, max_length=512)


class LogoutRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16, max_length=512)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "ResetPasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirmation must match.")
        return self


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @model_validator(mode="after")
    def validate_passwords(self) -> "ChangePasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirmation must match.")
        return self


class MessageResponse(BaseModel):
    message: str
