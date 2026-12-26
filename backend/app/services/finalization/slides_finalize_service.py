from uuid import UUID
from sqlalchemy.orm import Session
from fastapi import HTTPException

from ...models.slides_finalize_models import FinalizeSlidesRequest, FinalizeSlidesResponse
from ...models.sql_models import GenerationRequest
from ...persistence.slides_draft_repo import (
    get_generated_slides_by_request,
    delete_generated_slides_by_request,
)
from ...persistence.slides_repo import create_slide_deck
from ...core.exceptions import FinalizeStateError
from ..course_service import ensure_courses_belong_to_user


def finalize_slides(
    *,
    db: Session,
    req: FinalizeSlidesRequest,
    user_id: UUID,
) -> FinalizeSlidesResponse:
    # Die Sperre verhindert, dass ein Doppelklick zwei Decks anlegt.
    generation_req = db.query(GenerationRequest).filter(
        GenerationRequest.id == req.request_id
    ).with_for_update().first()

    if not generation_req:
        raise HTTPException(status_code=404, detail="Generation request not found.")

    if generation_req.user_id != user_id:
        raise HTTPException(status_code=403, detail="Access denied.")

    # Drafts laden
    drafts = get_generated_slides_by_request(db, req.request_id)

    if not drafts:
        raise FinalizeStateError("No generated slides found for this request.")

    slides = drafts
    if req.slides is not None:
        slides = sorted(req.slides, key=lambda s: s.position)
        if [(s.position, s.slide_type) for s in slides] != [(d.position, d.slide_type) for d in drafts]:
            raise HTTPException(
                status_code=422, detail="Die Folien passen nicht zu den generierten Entwürfen.",
            )

    # LV-Auswahl prüfen, bevor etwas gespeichert wird (SCRUM-85).
    # Unbekannte, gelöschte oder fremde LV: 404, dann wird nichts gespeichert.
    course_ids = ensure_courses_belong_to_user(db, user_id, req.course_ids)

    # Folien in finale Tabellen übertragen
    slides_data = [
        {
            "position": s.position,
            "slide_type": s.slide_type,
            "title": s.title,
            "bullets": s.bullets,
            "body_text": s.body_text,
            "examples": s.examples or [],
        }
        for s in slides
    ]

    deck = create_slide_deck(
        db=db,
        user_id=user_id,
        name=req.name,
        slides_data=slides_data,
        request_id=req.request_id,
        course_ids=course_ids,
    )

    delete_generated_slides_by_request(db, req.request_id)
    db.commit()

    return FinalizeSlidesResponse(
        deck_id=deck.id,
        saved_slides_count=len(slides),
        course_ids=course_ids,
    )
