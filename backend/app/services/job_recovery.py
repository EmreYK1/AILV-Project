import logging
from collections.abc import Callable
from uuid import UUID

from sqlalchemy.orm import Session

from ..db import JobSessionLocal
from ..models.job_models import JOB_TYPE_EXTEND_QUESTIONS
from ..models.sql_models import Job
from ..persistence.evaluation_repo import fail_unfinished_runs_for_job
from ..persistence.job_lock import is_job_locked
from ..persistence.job_repository import ACTIVE_JOB_STATUSES, get_unfinished_jobs, update_job
from .archive.draft_service import fail_extension_job
from .job_runner import discard_partial_results

logger = logging.getLogger(__name__)

INTERRUPTED_MESSAGE = (
    "Die Verarbeitung wurde durch einen Neustart des Servers unterbrochen. Bitte starten Sie sie erneut."
)


def fail_interrupted_jobs(session_factory: Callable[[], Session] = JobSessionLocal) -> None:
    with session_factory() as db:
        for job in get_unfinished_jobs(db):
            # Ein anderer Worker kann den Job noch ausführen oder ihn gerade beendet haben.
            if is_job_locked(job.id):
                continue
            db.refresh(job)
            if job.status in ACTIVE_JOB_STATUSES:
                logger.warning("Job %s was interrupted by a restart", job.id)
                _fail_interrupted_job(db, job)


def _fail_interrupted_job(db: Session, job: Job) -> None:
    if job.job_type == JOB_TYPE_EXTEND_QUESTIONS:
        request_id = UUID(job.request_data["existing_request_id"])
        fail_extension_job(db, request_id, job.user_id, job.id, error_message=INTERRUPTED_MESSAGE)
        return
    update_job(db, job.id, status="failed", error_message=INTERRUPTED_MESSAGE)
    fail_unfinished_runs_for_job(db, job.id)
    discard_partial_results(db, job.id)
