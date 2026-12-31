from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from .archive_models import Instruction
from .slides_models import SlideColumn, SlideDraft, SlideLayout


class DeckSlideItem(BaseModel):
    id: UUID
    position: int
    slide_type: str | None = None
    title: str | None = None
    bullets: list[str] = Field(default_factory=list)
    body_text: str | None = None
    examples: list[str] = Field(default_factory=list)
    layout: SlideLayout | None = None
    columns: list[SlideColumn] = Field(default_factory=list)
    notes: str | None = None
    created_at: datetime | None = None


class DeckListItem(BaseModel):
    id: UUID
    request_id: UUID | None = None
    name: str
    created_at: datetime | None = None
    slide_count: int = 0
    # Zugeordnete LVs (SCRUM-85); leer = keine LV / allgemein.
    course_ids: list[UUID] = Field(default_factory=list)


class DeckListResponse(BaseModel):
    decks: list[DeckListItem] = Field(default_factory=list)


class DeckDetailResponse(BaseModel):
    id: UUID
    request_id: UUID | None = None
    name: str
    created_at: datetime | None = None
    course_ids: list[UUID] = Field(default_factory=list)
    document_name: str | None = None  # hochgeladenes PDF, falls gespeichert
    slides: list[DeckSlideItem] = Field(default_factory=list)


class DeckDeleteResponse(BaseModel):
    success: bool
    deck_id: UUID
    message: str

class SlideUpdateItem(BaseModel):
    position: int
    slide_type: str | None = None
    title: str | None = None
    bullets: list[str] = Field(default_factory=list)
    body_text: str | None = None
    examples: list[str] = Field(default_factory=list)
    layout: SlideLayout | None = None
    columns: list[SlideColumn] = Field(default_factory=list)
    notes: str | None = None

class DeckUpdateRequest(BaseModel):
    slides: list[SlideUpdateItem] = Field(min_length=1)

    @field_validator("slides")
    @classmethod
    def _positions_are_unique(cls, slides: list[SlideUpdateItem]) -> list[SlideUpdateItem]:
        if len({slide.position for slide in slides}) != len(slides):
            raise ValueError("Slide positions must be unique.")
        return slides


class RegenerateSlideRequest(BaseModel):
    # Die Folie kommt vom Browser, weil sie noch nicht gespeicherte Änderungen enthalten kann.
    slide: SlideDraft
    instruction: Instruction = None


class DeckCoursesAssignmentRequest(BaseModel):
    course_ids: list[UUID] = Field(default_factory=list, description="Liste von LV-IDs; leer = keine LV")


class DeckCoursesAssignmentResponse(BaseModel):
    deck_id: UUID
    course_ids: list[UUID] = Field(default_factory=list)
