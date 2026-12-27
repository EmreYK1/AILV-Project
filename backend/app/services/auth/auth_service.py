import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...models.sql_models import User, PasswordResetToken
from ...models.auth_models import UserCreate, UserLogin
from ...core.auth_utils import (
    RESET_LINK_MINUTES,
    hash_password,
    verify_password,
    create_user_token,
)
from ...core.email_utils import send_reset_email

logger = logging.getLogger(__name__)

MAX_PASSWORD_BYTES = 72  # bcrypt ignoriert alles danach


def _hash_new_password(password: str) -> str:
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "message": f"Password must not exceed {MAX_PASSWORD_BYTES} bytes",
                "code": "auth_password_too_long",
            },
        )
    return hash_password(password)


def _find_user_by_email(db: Session, email: str) -> User | None:
    return db.query(User).filter(func.lower(User.email) == email).first()


def _find_user_by_username(db: Session, username: str) -> User | None:
    return db.query(User).filter(func.lower(User.username) == func.lower(username)).first()


def _hash_reset_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _ensure_account_is_available(db: Session, req: UserCreate) -> None:
    if _find_user_by_username(db, req.username):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "Username already exists",
                "code": "auth_username_exists",
            },
        )

    if _find_user_by_email(db, req.email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "Email already exists",
                "code": "auth_email_exists",
            },
        )


def register_user(db: Session, req: UserCreate) -> User:
    _ensure_account_is_available(db, req)

    user = User(
        username=req.username,
        email=req.email,
        password_hash=_hash_new_password(req.password),
    )

    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        # Eine gleichzeitige Registrierung war schneller.
        db.rollback()
        _ensure_account_is_available(db, req)
        raise
    db.refresh(user)

    return user


def login_user(db: Session, req: UserLogin) -> str:

    user = _find_user_by_username(db, req.username)

    if not verify_password(req.password, user.password_hash if user else None):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "message": "Invalid username or password",
                "code": "auth_invalid_credentials",
            },
        )

    return create_user_token(user)

def change_user_password(db: Session, user: User, current_password: str, new_password: str,) -> None:
    if not verify_password(current_password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Current password is incorrect",
                "code": "auth_current_password_incorrect",
            },
        )
    if new_password == current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "New password must differ from the old one",
                "code": "auth_password_unchanged",
            },
        )
    user.password_hash = _hash_new_password(new_password)
    _invalidate_reset_links(db, user.id)
    db.commit()
    db.refresh(user)


def _invalidate_reset_links(db: Session, user_id: UUID) -> None:
    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user_id).update(
        {PasswordResetToken.used: True}, synchronize_session=False,
    )


async def _send_reset_email(email: str, token: str) -> None:
    try:
        await send_reset_email(email, token)
    except Exception:
        logger.exception("Sending the password reset email failed")


def request_password_reset(db: Session, email: str, background_tasks: BackgroundTasks) -> None:
    user = _find_user_by_email(db, email)
    # Immer gleiches Verhalten nach außen (kein User-Enumeration-Leak)
    if not user:
        return
    raw_token = secrets.token_urlsafe(32)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=RESET_LINK_MINUTES)
    _invalidate_reset_links(db, user.id)
    reset_entry = PasswordResetToken(
        user_id=user.id,
        token=_hash_reset_token(raw_token),
        expires_at=expires_at,
        used=False,
    )
    db.add(reset_entry)
    db.commit()
    # Erst nach der Antwort senden, damit Dauer und Fehler das Konto nicht verraten.
    background_tasks.add_task(_send_reset_email, user.email, raw_token)

def reset_password_with_token(db: Session, token: str, new_password: str) -> None:
    reset_entry = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token == _hash_reset_token(token))
        .with_for_update()
        .first()
    )
    if not reset_entry:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid reset token",
        )
    if reset_entry.used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token was already used",
        )
    if reset_entry.expires_at < datetime.utcnow():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reset token expired",
        )
    user = db.query(User).filter(User.id == reset_entry.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid reset token",
        )
    user.password_hash = _hash_new_password(new_password)
    _invalidate_reset_links(db, user.id)
    db.commit()
