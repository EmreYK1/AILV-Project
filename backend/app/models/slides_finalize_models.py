from typing import Annotated, List
from uuid import UUID
from pydantic import BaseModel, Field, StringConstraints, field_validator

from .slides_models import SlideDraft


class FinalizeSlidesRequest(BaseModel):
    request_id: UUID
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=255)] = Field(
        ..., description="Name des Folien-Decks",
    )
    slides: list[SlideDraft] | None = Field(
        None, description="Bearbeitete Folien; ohne Angabe werden die Entwürfe gespeichert",
    )
    # Optionale LV-Auswahl (SCRUM-85). Leere Liste = keine LV / allgemein.
    course_ids: List[UUID] = Field(
        default_factory=list,
        description="IDs eigener Lehrveranstaltungen; leer = keine LV / allgemein",
    )

    @field_validator("course_ids")
    @classmethod
    def _remove_duplicate_course_ids(cls, value: List[UUID]) -> List[UUID]:
        return list(dict.fromkeys(value))


class FinalizeSlidesResponse(BaseModel):
    deck_id: UUID
    saved_slides_count: int
    course_ids: List[UUID] = Field(default_factory=list)