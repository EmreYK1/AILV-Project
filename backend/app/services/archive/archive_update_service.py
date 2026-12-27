from uuid import UUID

from sqlalchemy.orm import Session

from ...models.archive_models import ArchiveQuestionsResponse, ArchiveQuestionUpdate
from ...models.generate_models import (
    FACT_CHECK_CONTENT_FIELDS,
    GeneratedQuestion,
    manual_edit_fact_check,
)
from ...models.rename_models import RenameResponse
from ...models.sql_models import GenerationRequest
from ...core.exceptions import ArchiveNotFoundError, ArchiveServiceError, ContentValidationError
from ...persistence.archive_repo import get_questions_by_request_id, update_archive_questions
from ...persistence.course_repo import get_course_ids_for_questions
from ..validators.content_validator import validate_question
from .draft_service import load_question_collection
from fastapi import HTTPException


def update_questions_for_request(
    db: Session,
    generation_request: GenerationRequest,
    updates: list[ArchiveQuestionUpdate],
) -> ArchiveQuestionsResponse:
    try:
        request_id = generation_request.id
        questions = get_questions_by_request_id(db, request_id)

        if not questions:
            raise ArchiveNotFoundError(
                request_id=str(request_id),
                detail="No finalized questions found for this request",
            )

        existing_by_id = {str(q.id): q for q in questions}
        questions_to_update: list[tuple] = []

        for u in updates:
            qid = str(u.id)
            existing = existing_by_id.get(qid)
            if not existing:
                raise HTTPException(
                    status_code=404,
                    detail=f"Question {qid} not found for this request",
                )

            qtype = (existing.type or "").upper()

            try:
                validate_question(
                    {**u.model_dump(exclude={"id", "question"}), "stem": u.question, "type": qtype},
                    label=f"Question {qid}",
                )
            except ContentValidationError as exc:
                raise HTTPException(status_code=400, detail=exc.detail) from exc

            # Nur erlaubte Felder übernehmen
            update_dict: dict = {}
            if u.question is not None:
                update_dict["stem"] = u.question
            if u.difficulty is not None:
                update_dict["difficulty"] = u.difficulty
            if u.choices is not None:
                update_dict["choices"] = u.choices
            if u.correct_index is not None:
                update_dict["correct_index"] = u.correct_index
            if u.correct_indices is not None:
                update_dict["correct_indices"] = u.correct_indices
            if u.answer is not None:
                update_dict["answer"] = u.answer
            if u.rationale is not None:
                update_dict["rationale"] = u.rationale

            # Regel aus SCRUM-13 / SCRUM-63: Werden inhaltliche Felder einer bereits
            # geprueften Frage geaendert, verfaellt der Pruefbeleg -> Status not_checked.
            if getattr(existing, "fact_check", None) is not None:
                content_changed = any(
                    field in update_dict and update_dict[field] != getattr(existing, field, None)
                    for field in FACT_CHECK_CONTENT_FIELDS
                )
                if content_changed:
                    update_dict["fact_check"] = manual_edit_fact_check()

            questions_to_update.append((existing, update_dict))

        try:
            update_archive_questions(db, questions_to_update)
            db.commit()
        except Exception as exc:
            db.rollback()
            raise ArchiveServiceError("Failed to persist updated questions", str(exc))

        # Fragen neu laden für Response
        updated_questions = get_questions_by_request_id(db, request_id)
        question_ids = [q.id for q in updated_questions]
        courses_map = get_course_ids_for_questions(db, question_ids)

        mapped_questions = [
            GeneratedQuestion(
                id=q.id,
                question=q.stem or "",
                type=q.type or "",
                difficulty=q.difficulty or "",
                choices=q.choices,
                correct_index=q.correct_index,
                correct_indices=q.correct_indices,
                answer=q.answer,
                rationale=q.rationale,
                course_ids=courses_map.get(q.id, []),
                fact_check=getattr(q, "fact_check", None),
            )
            for q in updated_questions
        ]

        return ArchiveQuestionsResponse(
            request_id=generation_request.id,
            topic=generation_request.display_title,
            language=generation_request.language,
            questions=mapped_questions,
        )
    except (ArchiveNotFoundError, HTTPException):
        raise
    except Exception as exc:
        raise ArchiveServiceError(
            f"Failed to update questions for request {request_id}", str(exc)
        )


def rename_collection(db: Session, request_id: UUID, user_id: UUID, title: str) -> RenameResponse:
    collection = load_question_collection(db, request_id, user_id)
    collection.title = title
    db.commit()
    return RenameResponse(title=title)
