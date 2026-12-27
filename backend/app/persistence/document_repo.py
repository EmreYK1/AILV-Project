from datetime import timedelta
from uuid import UUID

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from ..models.sql_models import GenerationRequest, Question, SlideDeck, UploadedDocument


def create_document(db: Session, user_id: UUID, filename: str, content: bytes) -> UUID:
    document = UploadedDocument(user_id=user_id, filename=filename, content=content)
    db.add(document)
    db.flush()
    return document.id


def find_owned_document_id(db: Session, document_id: UUID, user_id: UUID) -> UUID | None:
    return db.query(UploadedDocument.id).filter(
        UploadedDocument.id == document_id, UploadedDocument.user_id == user_id,
    ).scalar()


def get_document_name(db: Session, request_id: UUID) -> str | None:
    return (
        db.query(UploadedDocument.filename)
        .join(GenerationRequest, GenerationRequest.upload_document_id == UploadedDocument.id)
        .filter(GenerationRequest.id == request_id)
        .scalar()
    )


def get_request_document(db: Session, request_id: UUID, user_id: UUID) -> UploadedDocument | None:
    return (
        db.query(UploadedDocument)
        .join(GenerationRequest, GenerationRequest.upload_document_id == UploadedDocument.id)
        .filter(GenerationRequest.id == request_id, GenerationRequest.user_id == user_id)
        .first()
    )


# Unbenutzt heißt: Es gibt dazu weder gespeicherte Fragen noch ein Foliendeck.
def delete_unused_documents(db: Session, min_age: timedelta) -> None:
    used = (
        db.query(GenerationRequest.id)
        .filter(
            GenerationRequest.upload_document_id == UploadedDocument.id,
            or_(
                db.query(Question.id).filter(Question.request_id == GenerationRequest.id).exists(),
                db.query(SlideDeck.id).filter(SlideDeck.request_id == GenerationRequest.id).exists(),
            ),
        )
        .exists()
    )
    db.query(UploadedDocument).filter(
        UploadedDocument.created_at < func.now() - min_age, ~used,
    ).delete(synchronize_session=False)
