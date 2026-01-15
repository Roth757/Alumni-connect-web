from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, field_validator


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=8)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    graduation_year: int | None = Field(None, ge=1990, le=2100)
    major: str | None = Field(None, max_length=200)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        if not any(c.isupper() for c in v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not any(c.islower() for c in v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v


class UserUpdate(BaseModel):
    first_name: str | None = Field(None, min_length=1, max_length=100)
    last_name: str | None = Field(None, min_length=1, max_length=100)
    graduation_year: int | None = Field(None, ge=1990, le=2100)
    major: str | None = Field(None, max_length=200)
    bio: str | None = Field(None, max_length=1000)
    linkedin_url: str | None = Field(None, max_length=500)
    current_company: str | None = Field(None, max_length=200)
    current_position: str | None = Field(None, max_length=200)
    location: str | None = Field(None, max_length=200)


class UserResponse(BaseModel):
    id: UUID
    email: str
    first_name: str
    last_name: str
    graduation_year: int | None
    major: str | None
    bio: str | None
    profile_picture_url: str | None
    linkedin_url: str | None
    current_company: str | None
    current_position: str | None
    location: str | None
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class RefreshTokenRequest(BaseModel):
    refresh_token: str
