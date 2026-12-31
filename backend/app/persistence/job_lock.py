from collections.abc import Awaitable, Callable, Iterator
from contextlib import contextmanager
from functools import wraps
from uuid import UUID

from sqlalchemy import func, select

from .. import db


def _lock_key(job_id: UUID):
    return func.hashtextextended(str(job_id), 0)


@contextmanager
def hold_job_lock(job_id: UUID) -> Iterator[None]:
    # PostgreSQL gibt die Sperre frei, sobald die Verbindung endet, also auch bei einem Absturz.
    with db.job_lock_engine.connect() as connection:
        connection.execute(select(func.pg_advisory_lock(_lock_key(job_id))))
        yield


def is_job_locked(job_id: UUID) -> bool:
    with db.job_lock_engine.connect() as connection:
        return not connection.scalar(select(func.pg_try_advisory_lock(_lock_key(job_id))))


def with_job_lock(run: Callable[..., Awaitable[None]]) -> Callable[..., Awaitable[None]]:
    @wraps(run)
    async def locked(job_id: UUID, *args, **kwargs) -> None:
        with hold_job_lock(job_id):
            await run(job_id, *args, **kwargs)

    return locked
