import logging
from collections.abc import Callable
from functools import partial
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..core.exceptions import (
    ContentValidationError,
    ImproveValidationError,
    LLMAPIError,
    LLMJSONError,
    SkeletonValidationError,
    SlideOutlineValidationError,
    SlidesContentValidationError,
    SlidesImproveValidationError,
)
from ..db import JobSessionLocal
from ..persistence.job_lock import with_job_lock
from ..persistence.job_repository import get_job, lock_collection_for_extension_job, update_job
from ..persistence.question_repo import delete_generated_questions_by_request
from ..persistence.slides_draft_repo import delete_generated_slides_by_request
from ..models.archive_models import RegenerateQuestionsRequest
from ..models.generate_models import GenerateRequest
from ..models.slides_models import SlidesGenerateRequest
from .archive.draft_service import fail_extension_job
from .batch_runner import (
    BatchFailedError, JobCancelledError, run_question_batches, run_question_revision, run_slide_batches,
)

logger = logging.getLogger(__name__)

INVALID_ANSWER_ERRORS = (
    LLMJSONError,
    SkeletonValidationError,
    ContentValidationError,
    ImproveValidationError,
    SlideOutlineValidationError,
    SlidesContentValidationError,
    SlidesImproveValidationError,
)


def job_error_message(error: Exception) -> str:
    cause = error.__cause__ if isinstance(error, BatchFailedError) else error
    if isinstance(cause, LLMAPIError):
        return cause.message
    if isinstance(cause, HTTPException):
        return cause.detail
    if isinstance(cause, INVALID_ANSWER_ERRORS):
        return "Die KI hat auch nach mehreren Versuchen kein brauchbares Ergebnis geliefert. Bitte versuchen Sie es erneut."
    return "Bei der Generierung ist ein unerwarteter Fehler aufgetreten. Bitte versuchen Sie es erneut."


def discard_partial_results(db: Session, job_id: UUID) -> None:
    job = get_job(db, job_id)
    if job is None or not job.result_data or "request_id" not in job.result_data:
        return
    request_id = UUID(job.result_data["request_id"])
    delete_generated_questions_by_request(db, request_id)
    delete_generated_slides_by_request(db, request_id)
    db.commit()


def ensure_job_not_cancelled(db, job_id: UUID) -> None:
    job = get_job(db, job_id)
    if job and job.status == "failed" and job.error_message == "Generierung wurde vom Nutzer abgebrochen.":
        raise JobCancelledError()

@with_job_lock
async def run_questions_job(
    job_id: UUID,
    request_data: dict,
    user_id: UUID,
    *,
    session_factory: Callable = JobSessionLocal,
    question_batch_runner: Callable = run_question_batches,
) -> None:
    db = session_factory()
    existing_request_id = None

    def ensure_job_can_write() -> None:
        if existing_request_id is None:
            ensure_job_not_cancelled(db, job_id)
        elif not lock_collection_for_extension_job(db, existing_request_id, user_id, job_id):
            raise JobCancelledError()

    try:
        raw_request_id = request_data.get("existing_request_id")
        if raw_request_id is not None:
            existing_request_id = UUID(str(raw_request_id))
        ensure_job_can_write()
        update_job(db, job_id, status="running", progress=0, stage_label="Wird gestartet")

        def on_progress(progress: int, stage_label: str) -> None:
            ensure_job_can_write()
            update_job(db, job_id, progress=progress, stage_label=stage_label)

        req = GenerateRequest.model_validate(request_data.get("generation_request", request_data))
        batch_options = (
            {"existing_request_id": existing_request_id, "before_write": ensure_job_can_write}
            if existing_request_id is not None else {}
        )
        if "revision" in request_data:
            question_batch_runner = partial(
                run_question_revision,
                revision=RegenerateQuestionsRequest.model_validate(request_data["revision"]),
            )
        accumulated_questions, shared_request_id = await question_batch_runner(
            job_id=job_id,
            req=req,
            user_id=user_id,
            db=db,
            on_progress=on_progress,
            **batch_options,
        )
        ensure_job_can_write()

        update_job(
            db,
            job_id,
            status="completed",
            progress=100,
            stage_label="Abgeschlossen",
            result_data={
                "request_id": str(shared_request_id),
                "questions": accumulated_questions,
            },
        )

    except JobCancelledError:
        if existing_request_id is not None:
            db.rollback()
            fail_extension_job(db, existing_request_id, user_id, job_id,
                               error_message="Nachgenerierung wurde beendet.")
        else:
            discard_partial_results(db, job_id)
    except Exception as e:
        logger.exception("Job %s failed", job_id)
        db.rollback()
        if existing_request_id is not None:
            fail_extension_job(
                db, existing_request_id, user_id, job_id, error_message=job_error_message(e),
            )
            return
        update_job(
            db,
            job_id,
            status="failed",
            error_message=job_error_message(e),
        )
        discard_partial_results(db, job_id)
    finally:
        db.close()

@with_job_lock
async def run_slides_job(
    job_id: UUID,
    request_data: dict,
    user_id: UUID,
    *,
    session_factory: Callable = JobSessionLocal,
    slide_batch_runner: Callable = run_slide_batches,
) -> None:
    db = session_factory()
    try:
        ensure_job_not_cancelled(db, job_id)
        update_job(db, job_id, status="running", progress=0, stage_label="Wird gestartet")

        def on_progress(progress: int, stage_label: str) -> None:
            ensure_job_not_cancelled(db, job_id)
            update_job(db, job_id, progress=progress, stage_label=stage_label)

        req = SlidesGenerateRequest(**request_data)
        accumulated_slides, shared_request_id = await slide_batch_runner(
            job_id=job_id,
            req=req,
            user_id=user_id,
            db=db,
            on_progress=on_progress,
        )
        ensure_job_not_cancelled(db, job_id)

        update_job(
            db,
            job_id,
            status="completed",
            progress=100,
            stage_label="Abgeschlossen",
            result_data={
                "request_id": str(shared_request_id),
                "slides": accumulated_slides,
            },
        )

    except JobCancelledError:
        discard_partial_results(db, job_id)
    except Exception as e:
        logger.exception("Job %s failed", job_id)
        db.rollback()
        update_job(
            db,
            job_id,
            status="failed",
            error_message=job_error_message(e),
        )
        discard_partial_results(db, job_id)
    finally:
        db.close()
