# services/finalize_questions_service.py

import copy
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ...models.finalization_models import FinalizeQuestionsRequest, FinalQuestion
from ...models.generate_models import FACT_CHECK_CONTENT_FIELDS, manual_edit_fact_check
from ...models.sql_models import GeneratedQuestion, Question
from ...persistence import course_repo
from ...persistence.question_repo import (
    get_generated_questions_by_request,
    add_final_question,
    delete_generated_questions_by_request,
)
from ...core.exceptions import ContentValidationError, FinalizeStateError
from ..course_service import ensure_courses_belong_to_user
from ..validators.content_validator import validate_question

QUESTION_FIELDS = (
    "type", "difficulty", "stem", "choices", "correct_index", "correct_indices", "answer", "rationale",
)


def ensure_valid_question(question: Question) -> None:
    try:
        validate_question(
            {field: getattr(question, field) for field in QUESTION_FIELDS}, label="Question",
        )
    except ContentValidationError as e:
        raise HTTPException(422, {"message": e.detail, "code": "question_invalid"}) from e


def final_question_values(generated: GeneratedQuestion, change: FinalQuestion) -> dict:
    """Inhalt des Entwurfs samt den Änderungen des Nutzers."""
    values = {}
    for field in QUESTION_FIELDS:
        changed_value = getattr(change, field)
        values[field] = changed_value if changed_value is not None else getattr(generated, field)

    fact_check = getattr(generated, "fact_check", None)
    if fact_check is not None:
        content_changed = any(values[field] != getattr(generated, field) for field in FACT_CHECK_CONTENT_FIELDS)
        fact_check = manual_edit_fact_check() if content_changed else copy.deepcopy(fact_check)
    return {**values, "fact_check": fact_check}


def persist_final_questions(
    db: Session,
    generated: list[GeneratedQuestion],
    selections: list[FinalQuestion],
    course_ids: list[UUID],
    user_id: UUID | None,
) -> list[Question]:
    """Stage final questions and course links in the caller transaction."""

    # LV-Auswahl erneut prüfen, bevor irgendetwas geschrieben wird: Eine LV kann
    # zwischen Generieren und Speichern gelöscht worden sein.
    if course_ids:
        if user_id is None:
            raise ValueError("user_id is required when course_ids are given")
        course_ids = ensure_courses_belong_to_user(db, user_id, course_ids)

    gq_map = {q.id: q for q in generated}
    new_questions: list[Question] = []

    for q in selections:
        gq = gq_map.get(q.generated_question_id)
        if not gq:
            raise HTTPException(422, "A selected question does not belong to this request.")

        question = Question(
            request_id=gq.request_id,
            prompt_id=gq.prompt_id,
            **final_question_values(gq, q),
        )
        ensure_valid_question(question)
        add_final_question(db, question)
        new_questions.append(question)

    if course_ids and new_questions:
        db.flush()
        course_repo.add_question_courses(db, [question.id for question in new_questions], course_ids)
    return new_questions


def finalize_questions(
    *, db: Session, req: FinalizeQuestionsRequest, user_id: UUID | None = None,
) -> int:
    generated = get_generated_questions_by_request(db, req.request_id)
    if not generated:
        raise FinalizeStateError("No generated questions found for this request")
    try:
        new_questions = persist_final_questions(db, generated, req.questions, req.course_ids, user_id)
        delete_generated_questions_by_request(db, req.request_id)
        db.commit()
    except IntegrityError:
        # Eine LV wurde genau zwischen Prüfung und Speichern gelöscht.
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Course not found",
        )

    return len(new_questions)
