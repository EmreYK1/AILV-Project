from fastapi import APIRouter, BackgroundTasks, Depends, Request, status
from sqlalchemy.orm import Session

from ..db import get_db
from ..models.auth_models import (
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    PasswordChangeRequest,
    EmailChangeRequest,
    VerifyEmailRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from ..services.auth.auth_service import (
    register_user,
    login_user,
    change_unverified_email,
    change_user_password,
    request_password_reset,
    resend_verification,
    reset_password_with_token,
    verify_email,
)
from ..core.auth_utils import get_auth_time, get_current_user, renew_user_token
from ..core.rate_limiter import (
    limit_forgot_password,
    limit_login,
    limit_password_check,
    limit_register,
    limit_reset_password,
    limit_verification_email,
    login_succeeded,
)
from ..models.sql_models import User

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse)
def register(
    req: UserCreate,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):

    limit_register(db, request)
    user = register_user(db, req, background_tasks)

    return user


@router.post("/login", response_model=TokenResponse)
def login(
    req: UserLogin,
    request: Request,
    db: Session = Depends(get_db),
):

    limit_login(db, request, req.username)
    token = login_user(db, req)
    login_succeeded(db, request, req.username)

    return TokenResponse(
        access_token=token,
        token_type="bearer",
    )

@router.post("/refresh", response_model=TokenResponse)
def refresh_session(
    current_user: User = Depends(get_current_user),
    auth_time: int = Depends(get_auth_time),
) -> TokenResponse:
    return TokenResponse(access_token=renew_user_token(current_user, auth_time))


@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.put("/password", status_code=status.HTTP_200_OK)
def change_password(
    body: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    limit_password_check(db, current_user.id)
    change_user_password(
        db,
        current_user,
        body.current_password,
        body.new_password,
    )
    return {"message": "Password updated"}

@router.put("/email", response_model=UserResponse)
def change_email(
    body: EmailChangeRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> User:
    limit_password_check(db, current_user.id)
    return change_unverified_email(db, current_user, body.email, body.current_password, background_tasks)


@router.post("/verification-email", status_code=status.HTTP_200_OK)
def send_verification_again(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    limit_verification_email(db, current_user.id)
    resend_verification(current_user)
    return {"message": "Verification email sent"}


@router.post("/verify-email", status_code=status.HTTP_200_OK)
def confirm_email(body: VerifyEmailRequest, db: Session = Depends(get_db)):
    verify_email(db, body.token)
    return {"message": "Email verified"}


@router.post("/forgot-password", status_code=status.HTTP_200_OK)
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    limit_forgot_password(db, request, body.email)
    request_password_reset(db, body.email, background_tasks)
    # Immer 200, egal ob E-Mail existiert oder nicht
    return {"message": "If the account exists, a reset email has been sent."}
@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    limit_reset_password(db, request)
    reset_password_with_token(db, body.token, body.new_password)
    return {"message": "Password has been reset successfully."}