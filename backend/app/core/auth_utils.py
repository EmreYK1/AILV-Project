import hashlib
import hmac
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


def create_user_token(user: User, expires_delta: Optional[timedelta] = None) -> str:
    # Der Fingerabdruck ändert sich mit dem Passwort und beendet damit ältere Anmeldungen.
    return create_access_token(
        {"sub": str(user.id), "pwd": _password_fingerprint(user)}, expires_delta,
    )


def get_current_user(token=Depends(security), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(
            token.credentials,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )

        user_id = UUID(payload["sub"])
        fingerprint = payload["pwd"]

    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid authentication")

    user = db.query(User).filter(User.id == user_id).first()

    if user is None or not hmac.compare_digest(fingerprint, _password_fingerprint(user)):
        raise HTTPException(status_code=401, detail="Invalid authentication")

    return user