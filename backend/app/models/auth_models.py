from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field, StringConstraints, computed_field
from uuid import UUID

LowercaseEmail = Annotated[EmailStr, AfterValidator(str.lower)]
# Ohne @, damit niemand eine E-Mail-Adresse (auch keine fremde) als Namen verwendet.
NewUsername = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^@]+$"),
]


class UserCreate(BaseModel):
    username: NewUsername
    email: LowercaseEmail
    password: str = Field(..., min_length=8)

class UserLogin(BaseModel):
    username: Annotated[str, StringConstraints(strip_whitespace=True)]
    password: str

class UserResponse(BaseModel):
    id: UUID
    username: str
    email: EmailStr
    email_verified_at: datetime | None = Field(exclude=True)

    @computed_field
    @property
    def email_verified(self) -> bool:
        return self.email_verified_at is not None

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8)

class EmailChangeRequest(BaseModel):
    email: LowercaseEmail
    current_password: str

class VerifyEmailRequest(BaseModel):
    token: str

class ForgotPasswordRequest(BaseModel):
    email: LowercaseEmail

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=8)