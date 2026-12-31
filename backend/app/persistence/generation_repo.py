from sqlalchemy.orm import Session
from ..models.sql_models import GenerationRequest as ORMGenReq
from ..models.generate_models import GenerateRequest
from .document_repo import find_owned_document_id
from uuid import UUID
from typing import Optional


def create_generation_request_db(
    db: Session,
    req: GenerateRequest,
    user_id: UUID,
    request_type: str = "questions",
    slide_count: Optional[int] = None,
) -> ORMGenReq:
    # Fremde oder inzwischen gelöschte Unterlagen werden nicht verknüpft.
    document_id = find_owned_document_id(db, req.upload_document_id, user_id) if req.upload_document_id else None
    db_req = ORMGenReq(
        user_id=user_id,
        request_type=request_type,
        topic=req.topic,
        language=req.language.value if hasattr(req.language, "value") else str(req.language),
        count=req.count,
        slide_count=slide_count,
        types=req.types,
        difficulty_distribution=req.difficulty_distribution,
        context_text=req.context_text,
        upload_context=req.upload_context,
        upload_document_id=document_id,
    )
    db.add(db_req)
    db.commit()
    db.refresh(db_req)

    return db_req

def get_generation_request(db: Session, request_id: UUID) -> ORMGenReq | None:
    return db.query(ORMGenReq).filter(ORMGenReq.id == request_id).first()
