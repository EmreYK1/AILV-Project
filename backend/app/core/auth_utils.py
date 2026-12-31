import hashlib
import hmac
import time
from datetime import datetime, timedelta
from typing import Optional
from uuid import UUID

from passlib.context import CryptContext
from jose import jwt, JWTError
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models.sql_models import User

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

security = HTTPBearer()

RESET_LINK_MINUTES = 15
VERIFICATION_LINK_LIFETIME = timedelta(hours=24)
SESSION_LIFETIME = timedelta(hours=8)
# Auch mit Verlängerung ist danach eine neue Anmeldung nötig.
MAX_SESSION_LIFETIME = timedelta(days=7)
VERIFICATION_PURPOSE = "verify-email"

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(password: str, password_hash: str | None) -> bool:
    # Ohne Hash rechnet passlib trotzdem, damit die Dauer kein Konto verrät.
    return pwd_context.verify(password, password_hash)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()

    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=60)

    to_encode.update({"exp": expire})

    return jwt.encode(
        to_encode,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )


def _password_fingerprint(user: User) -> str:
    return hmac.new(
        settings.jwt_secret_key.encode(), user.password_hash.encode(), hashlib.sha256,
    ).hexdigest()


def create_user_token(
    user: User, expires_delta: timedelta = SESSION_LIFETIME, auth_time: int | None = None,
) -> str:
    # Der Fingerabdruck ändert sich mit dem Passwort und beendet damit ältere Anmeldungen.
    return create_access_token(
        {
            "sub": str(user.id),
            "pwd": _password_fingerprint(user),
            "auth_time": int(time.time()) if auth_time is None else auth_time,
        },
        expires_delta,
    )


def _decode(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])


def get_auth_time(token=Depends(security)) -> int:
    try:
        return _decode(token.credentials)["auth_time"]
    except (JWTError, KeyError):
        raise HTTPException(status_code=401, detail="Invalid authentication")


def renew_user_token(user: User, auth_time: int) -> str:
    session_left = timedelta(seconds=auth_time - time.time()) + MAX_SESSION_LIFETIME
    return create_user_token(user, min(SESSION_LIFETIME, session_left), auth_time)


def create_verification_token(user: User) -> str:
    return create_access_token(
        {"sub": str(user.id), "email": user.email, "purpose": VERIFICATION_PURPOSE},
        VERIFICATION_LINK_LIFETIME,
    )


def read_verification_token(token: str) -> tuple[UUID, str] | None:
    try:
        payload = _decode(token)
        if payload["purpose"] != VERIFICATION_PURPOSE:
            return None
        return UUID(payload["sub"]), payload["email"]
    except (JWTError, KeyError, ValueError):
        return None


def get_current_user(token=Depends(security), db: Session = Depends(get_db)):
    try:
        payload = _decode(token.credentials)

        user_id = UUID(payload["sub"])
        fingerprint = payload["pwd"]

    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid authentication")

    user = db.query(User).filter(User.id == user_id).first()

    if user is None or not hmac.compare_digest(fingerprint, _password_fingerprint(user)):
        raise HTTPException(status_code=401, detail="Invalid authentication")

    return user