from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...models.archive_models import (
    AcceptArchiveDraftsRequest, ArchiveDraft, ArchiveDraftsResponse, EditedArchiveDraftSelection,
)
from ...models.finalization_models import FinalQuestion
from ...models.generate_models import GeneratedQuestion as QuestionResponse
from ...models.sql_models import GeneratedQuestion, GenerationRequest, Job, Question
from ...persistence.archive_repo import get_questions_by_request_id
from ...persistence.course_repo import get_course_ids_for_questions
from ...persistence.job_repository import (
    ACTIVE_JOB_STATUSES, find_active_extension_job, find_latest_extension_job, get_job,
    lock_question_collection, update_job,
)
from ...persistence.question_repo import (
    delete_generated_questions_by_ids, delete_generated_questions_by_request,
    get_generated_questions_by_ids, get_generated_questions_by_request,
)
from ..finalization.finalize_service import (
    ensure_valid_question, final_question_values, persist_final_questions,
)
from .duplicate_check import TextCandidate, annotate_drafts


def load_question_collection(
    db: Session, request_id: UUID, user_id: UUID, *, lock: bool = False
) -> GenerationRequest:
    query = db.query(GenerationRequest).filter(GenerationRequest.id == request_id)
    if lock:
        query = query.with_for_update()
    collection = query.first()
    if collection is None or collection.request_type != "questions":
        raise HTTPException(404, "Question collection not found.")
    if collection.user_id != user_id:
        raise HTTPException(403, "Access denied.")
    return collection


def _question_fields(item: GeneratedQuestion | Question) -> dict:
    return {
        "id": item.id, "question": item.stem, "type": item.type, "difficulty": item.difficulty,
        "choices": item.choices, "correct_index": item.correct_index,
        "correct_indices": item.correct_indices, "answer": item.answer, "rationale": item.rationale,
        "fact_check": item.fact_check,
    }


def _candidate(item: GeneratedQuestion | Question) -> TextCandidate:
    return TextCandidate(id=item.id, text=item.stem, created_at=getattr(item, "created_at", None))


def _revised_question_ids(job: Job | None) -> dict[UUID, UUID]:
    """Zu jedem Entwurf die Frage, deren neue Fassung er ist."""
    if job is None or "revision" not in job.request_data:
        return {}
    return {
        UUID(draft["id"]): UUID(draft["target_question_id"])
        for draft in (job.result_data or {}).get("questions", [])
    }


def list_archive_drafts(db: Session, request_id: UUID, user_id: UUID) -> ArchiveDraftsResponse:
    try:
        load_question_collection(db, request_id, user_id, lock=True)
        if find_active_extension_job(db, request_id, user_id, include_expired=True):
            return ArchiveDraftsResponse(request_id=request_id, drafts=[])

        job = find_latest_extension_job(db, request_id, user_id)
        target_ids = _revised_question_ids(job)
        existing = get_questions_by_request_id(db, request_id)
        targets = {question.id: question for question in existing if question.id in set(target_ids.values())}
        courses = get_course_ids_for_questions(db, list(targets))
        positions = {question.id: position for position, question in enumerate(existing)}
        raw_drafts = sorted(
            get_generated_questions_by_request(db, request_id),
            key=lambda draft: positions.get(target_ids.get(draft.id), len(positions)),
        )
        duplicates = annotate_drafts(
            [_candidate(draft) for draft in raw_drafts],
            existing=[_candidate(question) for question in existing],
            original_ids=target_ids,
        )

        revision = job.request_data.get("revision") if job is not None else None
        drafts = []
        for draft in raw_drafts:
            duplicate_of = duplicates[draft.id]
            # Bemängelt die Anmerkung nur die Antworten, bleibt der Fragetext zu Recht gleich.
            if duplicate_of and duplicate_of.kind == "original" and revision["instruction"]:
                duplicate_of = None
            target = targets.get(target_ids.get(draft.id))
            drafts.append(ArchiveDraft(
                **_question_fields(draft),
                duplicate_of=duplicate_of,
                target_question=target and QuestionResponse(
                    **_question_fields(target), course_ids=courses.get(target.id, []),
                ),
            ))
        return ArchiveDraftsResponse(
            request_id=request_id,
            drafts=drafts,
            unrevised_count=len(revision["question_ids"]) - len(target_ids) if revision and drafts else 0,
        )
    finally:
        db.rollback()


def _load_selected_drafts(
    db: Session, request_id: UUID, user_id: UUID, ids: list[UUID],
) -> list[GeneratedQuestion]:
    load_question_collection(db, request_id, user_id, lock=True)
    if find_active_extension_job(db, request_id, user_id, include_expired=True):
        raise HTTPException(409, "Question collection has an unfinished extension job.")

    generated = get_generated_questions_by_ids(db, ids)
    if any(draft.request_id != request_id for draft in generated):
        raise HTTPException(403, "A selected draft belongs to another collection.")
    if len(generated) != len(ids):
        raise HTTPException(409, "A selected draft is no longer available.")
    return generated


def _delete_selection(db: Session, request_id: UUID, ids: list[UUID]) -> int:
    deleted = delete_generated_questions_by_ids(db, request_id, ids)
    if deleted != len(ids):
        raise HTTPException(409, "A selected draft is no longer available.")
    return deleted


def _selections(payload: EditedArchiveDraftSelection) -> list[FinalQuestion]:
    edits = {change.generated_question_id: change for change in payload.changes}
    return [
        edits.get(draft_id) or FinalQuestion(generated_question_id=draft_id)
        for draft_id in payload.generated_question_ids
    ]


def accept_archive_drafts(
    db: Session, request_id: UUID, user_id: UUID, payload: AcceptArchiveDraftsRequest,
) -> int:
    try:
        ids = payload.generated_question_ids
        drafts = _load_selected_drafts(db, request_id, user_id, ids)
        questions = persist_final_questions(db, drafts, _selections(payload), payload.course_ids, user_id)
        _delete_selection(db, request_id, ids)
        db.commit()
        return len(questions)
    except IntegrityError as exc:
        db.rollback()
        if getattr(exc.orig, "pgcode", None) == "23503" and payload.course_ids:
            raise HTTPException(404, "Course not found") from exc
        raise
    except Exception:
        db.rollback()
        raise


def replace_archive_questions(
    db: Session, request_id: UUID, user_id: UUID, payload: EditedArchiveDraftSelection,
) -> int:
    try:
        ids = payload.generated_question_ids
        drafts = {draft.id: draft for draft in _load_selected_drafts(db, request_id, user_id, ids)}
        target_ids = _revised_question_ids(find_latest_extension_job(db, request_id, user_id))
        questions = {question.id: question for question in get_questions_by_request_id(db, request_id)}

        for selection in _selections(payload):
            draft = drafts[selection.generated_question_id]
            question = questions.get(target_ids.get(draft.id))
            if question is None:
                raise HTTPException(409, "The question to replace is no longer available.")
            # ID und LV-Zuordnung der bestehenden Frage bleiben erhalten.
            question.prompt_id = draft.prompt_id
            for field, value in final_question_values(draft, selection).items():
                setattr(question, field, value)
            ensure_valid_question(question)

        replaced = _delete_selection(db, request_id, ids)
        db.commit()
        return replaced
    except Exception:
        db.rollback()
        raise


def discard_archive_drafts(
    db: Session, request_id: UUID, user_id: UUID, ids: list[UUID],
) -> int:
    try:
        _load_selected_drafts(db, request_id, user_id, ids)
        discarded = _delete_selection(db, request_id, ids)
        db.commit()
        return discarded
    except Exception:
        db.rollback()
        raise


def fail_extension_job(
    db: Session, request_id: UUID, user_id: UUID, job_id: UUID,
    *, error_message: str, stage_label: str | None = None,
) -> Job | None:
    """Clear drafts and fail the job atomically while it still owns the collection."""
    try:
        collection_exists = lock_question_collection(db, request_id, user_id)
        job = get_job(db, job_id, lock=True)
        if job is None or job.status not in ACTIVE_JOB_STATUSES:
            db.commit()
            return job
        if collection_exists:
            delete_generated_questions_by_request(db, request_id)
        return update_job(
            db, job_id, status="failed", stage_label=stage_label,
            error_message=error_message, result_data={},
        )
    except Exception:
        db.rollback()
        raise
