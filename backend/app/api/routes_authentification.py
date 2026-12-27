from fastapi import APIRouter, BackgroundTasks, Depends, Request, status
from sqlalchemy.orm import Session

from ..db import get_db
from ..models.auth_models import (
    UserCreate,
    UserLogin,
    UserResponse,
    TokenResponse,
    PasswordChangeRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
)
from ..services.auth.auth_service import (
    register_user,
    login_user,
    change_user_password,
    request_password_reset,
    reset_password_with_token,
)
from ..core.auth_utils import get_current_user
from ..core.rate_limiter import (
    limit_change_password,
    limit_forgot_password,
    limit_login,
    limit_register,
    limit_reset_password,
    login_succeeded,
)
from ..models.sql_models import User

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse)
def register(
    req: UserCreate,
    request: Request,
    db: Session = Depends(get_db),
):

    limit_register(request)
    user = register_user(db, req)

    return user


@router.post("/login", response_model=TokenResponse)
def login(
    req: UserLogin,
    request: Request,
    db: Session = Depends(get_db),
):

    limit_login(request, req.username)
    token = login_user(db, req)
    login_succeeded(request, req.username)

    return TokenResponse(
        access_token=token,
        token_type="bearer",
    )

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@router.put("/password", status_code=status.HTTP_200_OK)
def change_password(
    body: PasswordChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    limit_change_password(current_user.id)
    change_user_password(
        db,
        current_user,
        body.current_password,
        body.new_password,
    )
    return {"message": "Password updated"}

@router.post("/forgot-password", status_code=status.HTTP_200_OK)
def forgot_password(
    body: ForgotPasswordRequest,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    limit_forgot_password(request, body.email)
    request_password_reset(db, body.email, background_tasks)
    # Immer 200, egal ob E-Mail existiert oder nicht
    return {"message": "If the account exists, a reset email has been sent."}
@router.post("/reset-password", status_code=status.HTTP_200_OK)
def reset_password(
    body: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    limit_reset_password(request)
    reset_password_with_token(db, body.token, body.new_password)
    return {"message": "Password has been reset successfully."}