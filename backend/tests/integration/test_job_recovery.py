"""Unterbrochene Jobs nach einem Neustart und Aufräumen gescheiterter Jobs, mit PostgreSQL."""
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest

from app.models.sql_models import (
    EvaluationRun, EvaluationTestSet, GeneratedQuestion, GeneratedSlide, Job, PromptEntry,
)
from app.persistence.job_lock import hold_job_lock, is_job_locked
from app.persistence.job_repository import update_job
from app.services.job_recovery import INTERRUPTED_MESSAGE, fail_interrupted_jobs
from app.services.job_runner import run_questions_job


@pytest.fixture
def drafts(db_session, test_generation_request):
    prompt = PromptEntry(request_id=test_generation_request.id, stage="IMPROVE", prompt_text="Prompt")
    db_session.add(prompt)
    db_session.flush()
    ids = {"request_id": test_generation_request.id, "prompt_id": prompt.id}
    db_session.add_all([
        GeneratedQuestion(**ids, stage="IMPROVE", type="SCQ", stem="Was ist SQL?"),
        GeneratedSlide(**ids, stage="SLIDES_IMPROVE", position=1, slide_type="title", title="SQL"),
    ])
    db_session.commit()
    return test_generation_request.id


def _count_drafts(db_session) -> int:
    return db_session.query(GeneratedQuestion).count() + db_session.query(GeneratedSlide).count()


def test_running_job_without_worker_is_failed_and_its_drafts_are_removed(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine, drafts,
):
    job_id = job_factory(test_user, status="running").id
    update_job(db_session, job_id, result_data={"request_id": str(drafts), "questions": []})
    db_session.close()

    fail_interrupted_jobs(db_session_factory)

    job = db_session.get(Job, job_id)
    assert (job.status, job.error_message) == ("failed", INTERRUPTED_MESSAGE)
    assert _count_drafts(db_session) == 0


def test_job_of_another_worker_keeps_running(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine,
):
    job_id = job_factory(test_user, status="running").id
    db_session.close()

    with hold_job_lock(job_id):
        fail_interrupted_jobs(db_session_factory)

    assert db_session.get(Job, job_id).status == "running"


@pytest.mark.parametrize("age, status", [
    (timedelta(seconds=5), "pending"),
    (timedelta(minutes=5), "failed"),
])
def test_pending_job_is_failed_only_after_the_grace_period(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine, age, status,
):
    job = job_factory(test_user)
    job.created_at = datetime.now(timezone.utc) - age
    job_id = job.id
    db_session.commit()
    db_session.close()

    fail_interrupted_jobs(db_session_factory)

    assert db_session.get(Job, job_id).status == status


def test_finished_job_is_not_changed(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine,
):
    job_id = job_factory(test_user, status="completed").id
    db_session.close()

    fail_interrupted_jobs(db_session_factory)

    assert db_session.get(Job, job_id).status == "completed"


def test_interrupted_extension_removes_drafts_of_the_collection(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine, drafts,
):
    job = job_factory(test_user, status="running", job_type="extend_questions")
    job.request_data = {"existing_request_id": str(drafts)}
    job_id = job.id
    db_session.commit()
    db_session.close()

    fail_interrupted_jobs(db_session_factory)

    job = db_session.get(Job, job_id)
    assert (job.status, job.error_message) == ("failed", INTERRUPTED_MESSAGE)
    assert db_session.query(GeneratedQuestion).count() == 0


def test_interrupted_evaluation_also_fails_its_run(
    db_session, db_session_factory, test_user, job_factory, job_lock_engine,
):
    job_id = job_factory(test_user, status="running", job_type="evaluation").id
    test_set = EvaluationTestSet(user_id=test_user.id, name="Datenbanken")
    db_session.add(test_set)
    db_session.flush()
    run = EvaluationRun(
        test_set_id=test_set.id, provider="ollama", model="qwen3:8b", status="running", job_id=job_id,
    )
    db_session.add(run)
    db_session.commit()
    run_id = run.id
    db_session.close()

    fail_interrupted_jobs(db_session_factory)

    run = db_session.get(EvaluationRun, run_id)
    assert run.status == "failed" and run.finished_at is not None
    assert db_session.get(Job, job_id).status == "failed"


async def test_job_holds_its_lock_only_while_it_runs(
    db_session, db_session_factory, test_user, job_factory, request_data, job_lock_engine, monkeypatch,
):
    monkeypatch.setattr("app.persistence.job_lock.hold_job_lock", hold_job_lock)
    job_id, user_id = job_factory(test_user).id, test_user.id
    db_session.close()
    locked_during_run = []

    async def batch_runner(**kwargs):
        locked_during_run.append(is_job_locked(job_id))
        return [], uuid4()

    await run_questions_job(
        job_id, request_data, user_id,
        session_factory=db_session_factory, question_batch_runner=batch_runner,
    )

    assert locked_during_run == [True]
    assert not is_job_locked(job_id)


@pytest.mark.parametrize("cancelled", [False, True])
async def test_failed_or_cancelled_job_removes_finished_batches(
    db_session, db_session_factory, test_user, job_factory, request_data, drafts, cancelled,
):
    job_id, user_id = job_factory(test_user).id, test_user.id
    db_session.close()

    async def batch_runner(*, db, on_progress, **kwargs):
        update_job(db, job_id, result_data={"request_id": str(drafts), "questions": []})
        if cancelled:
            update_job(
                db, job_id, status="failed", error_message="Generierung wurde vom Nutzer abgebrochen.",
            )
            on_progress(33, "Grundstruktur wird erstellt")
        raise RuntimeError("Batch 2 ist gescheitert")

    await run_questions_job(
        job_id, request_data, user_id,
        session_factory=db_session_factory, question_batch_runner=batch_runner,
    )

    assert db_session.get(Job, job_id).status == "failed"
    assert _count_drafts(db_session) == 0
