from uuid import UUID

from pydantic import BaseModel

class PDFUploadResponse(BaseModel):
    filename: str
    char_count: int
    extracted_text: str
    document_id: UUID | None = None
