# Begrenzt Anmelde-, Konto- und Reset-Versuche innerhalb eines Zeitfensters.
# Die Versuche stehen in der Datenbank, damit alle Worker gemeinsam zählen.
import hashlib
import hmac
import math
import time
from uuid import UUID

from fastapi import HTTPException, Request, status
from sqlalchemy.orm import Session

from ..config import settings
from ..persistence import rate_limit_repo

clock = time.time


def _client_ip(request: Request) -> str:
    # X-Real-IP kommt von nginx. Ohne Proxy könnte man den Header fälschen.
    if settings.trust_proxy_headers and "x-real-ip" in request.headers:
        return request.headers["x-real-ip"]
    return request.client.host


def _key(*parts: str) -> str:
    # Als Hash, damit keine IP- oder E-Mail-Adressen in der Tabelle stehen.
    return hmac.new(settings.jwt_secret_key.encode(), repr(parts).encode(), hashlib.sha256).hexdigest()


def _count_attempt(db: Session, limits: dict[str, int]) -> None:
    window = settings.rate_limit_window_seconds
    now = clock()
    rate_limit_repo.lock_attempts(db)
    rate_limit_repo.delete_attempts_until(db, now - window)

    for key, limit in limits.items():
        attempts = rate_limit_repo.get_attempts(db, key)
        if len(attempts) >= limit:
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={
                    "message": "Too many attempts. Please try again later.",
                    "code": "auth_rate_limited",
                },
                headers={"Retry-After": str(math.ceil(attempts[0] + window - now))},
            )

    rate_limit_repo.add_attempts(db, list(limits), now)
    db.commit()


def limit_login(db: Session, request: Request, username: str) -> None:
    ip = _client_ip(request)
    _count_attempt(db, {
        # IP und Name zusammen, damit niemand fremde Konten aussperren kann
        _key("login-user", ip, username.lower()): settings.login_rate_limit_per_user,
        _key("login-ip", ip): settings.login_rate_limit_per_ip,
    })


def login_succeeded(db: Session, request: Request, username: str) -> None:
    # Nur Fehlversuche sollen zählen.
    ip = _client_ip(request)
    rate_limit_repo.lock_attempts(db)
    rate_limit_repo.delete_attempts(db, _key("login-user", ip, username.lower()))
    rate_limit_repo.delete_latest_attempt(db, _key("login-ip", ip))
    db.commit()


def limit_register(db: Session, request: Request) -> None:
    _count_attempt(db, {
        _key("register-ip", _client_ip(request)): settings.register_rate_limit_per_ip,
    })


def limit_password_check(db: Session, user_id: UUID) -> None:
    _count_attempt(db, {
        _key("password-user", str(user_id)): settings.change_password_rate_limit_per_user,
    })


def limit_verification_email(db: Session, user_id: UUID) -> None:
    _count_attempt(db, {
        _key("verification-user", str(user_id)): settings.verification_email_rate_limit_per_user,
    })


def limit_forgot_password(db: Session, request: Request, email: str) -> None:
    _count_attempt(db, {
        _key("forgot-email", email.lower()): settings.forgot_password_rate_limit_per_email,
        _key("forgot-ip", _client_ip(request)): settings.forgot_password_rate_limit_per_ip,
    })


def limit_reset_password(db: Session, request: Request) -> None:
    _count_attempt(db, {
        _key("reset-ip", _client_ip(request)): settings.reset_password_rate_limit_per_ip,
    })
