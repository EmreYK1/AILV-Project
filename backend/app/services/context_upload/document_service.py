from datetime import timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from ...core.exceptions import ArchiveNotFoundError
from ...models.sql_models import UploadedDocument
from ...persistence.document_repo import create_document, delete_unused_documents, get_request_document

# So lange bleibt Zeit, aus einem Upload Fragen oder Folien zu erstellen und zu speichern.
UNUSED_DOCUMENT_LIFETIME = timedelta(days=7)


def store_document(db: Session, user_id: UUID, filename: str, content: bytes) -> UUID:
    delete_unused_documents(db, UNUSED_DOCUMENT_LIFETIME)
    document_id = create_document(db, user_id, filename, content)
    db.commit()
    return document_id


def load_request_document(db: Session, request_id: UUID, user_id: UUID) -> UploadedDocument:
    document = get_request_document(db, request_id, user_id)
    if document is None:
        raise ArchiveNotFoundError(request_id=str(request_id), detail="No uploaded document")
    return document
