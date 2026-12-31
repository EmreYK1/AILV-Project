# backend\app\models\archive_models.py
# Pydantic-Modelle für das Archiv finalisierter Fragen

from uuid import UUID
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator
from typing import Annotated, List, Literal, Optional
from datetime import datetime

from .finalization_models import FinalQuestion
from .generate_models import MAX_QUESTION_COUNT, GeneratedQuestion

MAX_INSTRUCTION_LENGTH = 2_000


def _blank_to_none(text: str | None) -> str | None:
    return (text or "").strip() or None


Instruction = Annotated[str | None, Field(max_length=MAX_INSTRUCTION_LENGTH), AfterValidator(_blank_to_none)]


def _ensure_unique(ids: list[UUID]) -> list[UUID]:
    if len(set(ids)) != len(ids):
        raise ValueError("IDs must be unique.")
    return ids


IdSelection = Annotated[list[UUID], Field(min_length=1), AfterValidator(_ensure_unique)]


class DuplicateOf(BaseModel):
    """Verweis auf die Quelle eines Duplikats in der Entwurfsvorschau."""
    kind: Literal["existing", "draft", "original"]
    id: UUID


# Einzelnes Archiv-Thema mit Metadaten
class ArchiveTopicResponse(BaseModel):
    request_id: UUID
    topic: str
    language: str
    question_count: int
    types: List[str] = Field(default_factory=list)  # Fragetypen (MCQ, SHORT_ANSWER, TRUE_FALSE)
    created_at: datetime
    finalized_at: datetime


# Liste aller Archiv-Themen
class ArchiveTopicsResponse(BaseModel):
    topics: List[ArchiveTopicResponse] = Field(default_factory=list)


# Alle finalisierten Fragen zu einem Archiv-Thema
class ArchiveQuestionsResponse(BaseModel):
    request_id: UUID
    topic: str
    language: str
    document_name: str | None = None  # hochgeladenes PDF, falls gespeichert
    questions: List[GeneratedQuestion] = Field(default_factory=list)


# Models für Update-Request zum Bearbeiten archivierter Fragen
class ArchiveQuestionUpdate(BaseModel):
    id: UUID
    question: str
    difficulty: str
    choices: Optional[List[str]] = None
    correct_index: Optional[int] = None
    correct_indices: Optional[List[int]] = None
    answer: Optional[str] = None
    rationale: Optional[str] = None


class UpdateArchiveQuestionsRequest(BaseModel):
    questions: List[ArchiveQuestionUpdate] = Field(default_factory=list)

class ArchiveDeleteResponse(BaseModel):
    success: bool
    request_id: UUID
    message: str

class ArchiveDraft(GeneratedQuestion):
    """Entwurf inkl. optionaler Duplikatsmarkierung."""
    duplicate_of: Optional[DuplicateOf] = None
    # Gesetzt, wenn der Entwurf eine neue Fassung dieser Frage ist.
    target_question: Optional[GeneratedQuestion] = None


class ArchiveDraftsResponse(BaseModel):
    request_id: UUID
    drafts: list[ArchiveDraft]
    # Markierte Fragen, zu denen die KI keine brauchbare neue Fassung geliefert hat.
    unrevised_count: int = 0


class ArchiveQuestionSelection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    question_ids: IdSelection


class RegenerateQuestionsRequest(ArchiveQuestionSelection):
    question_ids: IdSelection = Field(max_length=MAX_QUESTION_COUNT)
    instruction: Instruction = None


class DeleteArchiveQuestionsResponse(BaseModel):
    request_id: UUID
    deleted_count: int
    collection_deleted: bool


class ArchiveDraftSelection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    generated_question_ids: IdSelection


class EditedArchiveDraftSelection(ArchiveDraftSelection):
    changes: list[FinalQuestion] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_changes(self):
        edited_ids = {change.generated_question_id for change in self.changes}
        if len(edited_ids) != len(self.changes) or not edited_ids <= set(self.generated_question_ids):
            raise ValueError("Each change must refer to a distinct selected draft.")
        return self


class AcceptArchiveDraftsRequest(EditedArchiveDraftSelection):
    course_ids: list[UUID] = Field(default_factory=list)


class AcceptArchiveDraftsResponse(BaseModel):
    request_id: UUID
    accepted_count: int


class ReplaceArchiveQuestionsResponse(BaseModel):
    request_id: UUID
    replaced_count: int


class DiscardArchiveDraftsResponse(BaseModel):
    request_id: UUID
    discarded_count: int
