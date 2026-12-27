from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from ...models.archive_models import DeleteArchiveQuestionsResponse
from ...models.sql_models import User
from ...persistence.archive_repo import (
    delete_generation_request,
    delete_questions,
    get_generation_request_by_id,
    get_questions_by_request_id,
)
from ...persistence.job_repository import find_active_extension_job
from .draft_service import load_question_collection


def delete_archive_entry(db: Session, request_id: UUID, current_user: User) -> dict:
    generation_request = get_generation_request_by_id(db, request_id)
    if not generation_request:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found")
    if generation_request.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not allowed to delete this resource",
        )
    delete_generation_request(db, generation_request)
    return {
        "success": True,
        "request_id": request_id,
        "message": "Archive entry deleted successfully",
    }


def delete_archive_questions(
    db: Session, request_id: UUID, user_id: UUID, question_ids: list[UUID],
) -> DeleteArchiveQuestionsResponse:
    try:
        collection = load_question_collection(db, request_id, user_id, lock=True)
        if find_active_extension_job(db, request_id, user_id):
            raise HTTPException(status.HTTP_409_CONFLICT, "Question collection has an unfinished extension job.")
        deleted_count = delete_questions(db, request_id, question_ids)
        if deleted_count != len(question_ids):
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Question not found.")

        # Eine Sammlung ohne Fragen wäre im Archiv nicht mehr zu sehen.
        collection_deleted = not get_questions_by_request_id(db, request_id)
        if collection_deleted:
            delete_generation_request(db, collection)
        else:
            db.commit()
        return DeleteArchiveQuestionsResponse(
            request_id=request_id, deleted_count=deleted_count, collection_deleted=collection_deleted,
        )
    except Exception:
        db.rollback()
        raise
