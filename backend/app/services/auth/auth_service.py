import asyncio
import hashlib
import logging
import secrets
from collections.abc import Awaitable, Callable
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
    create_verification_token,
    read_verification_token,
)
from ...core.email_utils import send_reset_email, send_verification_email
from .common_passwords import is_password_too_common

logger = logging.getLogger(__name__)

MAX_PASSWORD_BYTES = 72  # bcrypt ignoriert alles danach


def _hash_new_password(password: str, username: str, email: str) -> str:
    if len(password.encode()) > MAX_PASSWORD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "message": f"Password must not exceed {MAX_PASSWORD_BYTES} bytes",
                "code": "auth_password_too_long",
            },
        )
    if is_password_too_common(password, username, email):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={
                "message": "Password is too easy to guess",
                "code": "auth_password_too_common",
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

    _ensure_email_is_available(db, req.email)


def _ensure_email_is_available(db: Session, email: str) -> None:
    if _find_user_by_email(db, email):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": "Email already exists",
                "code": "auth_email_exists",
            },
        )


def register_user(db: Session, req: UserCreate, background_tasks: BackgroundTasks) -> User:
    _ensure_account_is_available(db, req)

    user = User(
        username=req.username,
        email=req.email,
        password_hash=_hash_new_password(req.password, req.username, req.email),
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
    _send_verification_later(user, background_tasks)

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

def _ensure_current_password(user: User, password: str) -> None:
    if not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "Current password is incorrect",
                "code": "auth_current_password_incorrect",
            },
        )


def change_user_password(db: Session, user: User, current_password: str, new_password: str,) -> None:
    _ensure_current_password(user, current_password)
    if new_password == current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "New password must differ from the old one",
                "code": "auth_password_unchanged",
            },
        )
    user.password_hash = _hash_new_password(new_password, user.username, user.email)
    _invalidate_reset_links(db, user.id)
    db.commit()
    db.refresh(user)


def _send_verification_later(user: User, background_tasks: BackgroundTasks) -> None:
    background_tasks.add_task(
        _send_logged, send_verification_email, user.email, create_verification_token(user),
    )


def resend_verification(user: User) -> None:
    if user.email_verified_at:
        return
    try:
        asyncio.run(send_verification_email(user.email, create_verification_token(user)))
    except Exception:
        logger.exception("Sending the verification email failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={"message": "Email could not be sent", "code": "auth_email_not_sent"},
        ) from None


def verify_email(db: Session, token: str) -> None:
    claims = read_verification_token(token)
    # Der Vergleich mit der Adresse macht Links an eine korrigierte Adresse ungültig.
    user = db.query(User).filter(User.id == claims[0], User.email == claims[1]).first() if claims else None
    if not user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"message": "Invalid verification link", "code": "auth_verification_link_invalid"},
        )
    _mark_email_verified(user)
    db.commit()


def _mark_email_verified(user: User) -> None:
    if not user.email_verified_at:
        user.email_verified_at = datetime.now(timezone.utc)


def change_unverified_email(
    db: Session, user: User, email: str, current_password: str, background_tasks: BackgroundTasks,
) -> User:
    if user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": "Email is already verified", "code": "auth_email_already_verified"},
        )
    _ensure_current_password(user, current_password)
    if email != user.email:
        _ensure_email_is_available(db, email)
        user.email = email
        _invalidate_reset_links(db, user.id)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            _ensure_email_is_available(db, email)
            raise
        db.refresh(user)
    _send_verification_later(user, background_tasks)
    return user


def _invalidate_reset_links(db: Session, user_id: UUID) -> None:
    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == user_id).update(
        {PasswordResetToken.used: True}, synchronize_session=False,
    )


async def _send_logged(send: Callable[[str, str], Awaitable[None]], email: str, token: str) -> None:
    try:
        await send(email, token)
    except Exception:
        logger.exception("Sending an email failed")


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
    background_tasks.add_task(_send_logged, send_reset_email, user.email, raw_token)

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
    user.password_hash = _hash_new_password(new_password, user.username, user.email)
    # Der Link kam per E-Mail an, die Adresse gehört also dem Nutzer.
    _mark_email_verified(user)
    _invalidate_reset_links(db, user.id)
    db.commit()
