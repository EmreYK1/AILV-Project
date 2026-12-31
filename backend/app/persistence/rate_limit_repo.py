# backend/app/persistence/rate_limit_repo.py
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..models.sql_models import RateLimitAttempt

RATE_LIMIT_LOCK_ID = 7340015  # beliebig, darf nur nirgends sonst vorkommen


def lock_attempts(db: Session) -> None:
    # Gilt bis zum Commit, damit gleichzeitige Anfragen nacheinander zählen.
    db.execute(select(func.pg_advisory_xact_lock(RATE_LIMIT_LOCK_ID)))


def delete_attempts_until(db: Session, timestamp: float) -> None:
    db.execute(delete(RateLimitAttempt).where(RateLimitAttempt.attempted_at <= timestamp))


def get_attempts(db: Session, key: str) -> list[float]:
    return list(db.scalars(
        select(RateLimitAttempt.attempted_at)
        .where(RateLimitAttempt.key == key)
        .order_by(RateLimitAttempt.attempted_at)
    ))


def add_attempts(db: Session, keys: list[str], timestamp: float) -> None:
    db.add_all(RateLimitAttempt(key=key, attempted_at=timestamp) for key in keys)


def delete_attempts(db: Session, key: str) -> None:
    db.execute(delete(RateLimitAttempt).where(RateLimitAttempt.key == key))


def delete_latest_attempt(db: Session, key: str) -> None:
    latest = select(func.max(RateLimitAttempt.id)).where(RateLimitAttempt.key == key).scalar_subquery()
    db.execute(delete(RateLimitAttempt).where(RateLimitAttempt.id == latest))
