from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..core.auth_utils import get_current_user
from ..db import get_db
from ..models.rename_models import RenameRequest, RenameResponse
from ..models.slides_archive_models import (
    DeckCoursesAssignmentRequest,
    DeckCoursesAssignmentResponse,
    DeckDeleteResponse,
    DeckDetailResponse,
    DeckListResponse,
    DeckUpdateRequest,
    RegenerateSlideRequest,
)
from ..models.slides_models import SlideDraft
from ..models.sql_models import User
from ..services.archive.slides_archive_service import (
    assign_courses_to_deck,
    get_deck_with_slides,
    list_user_decks,
    propose_slide_revision,
    remove_deck,
    rename_deck,
    modify_deck,
)

slides_archive_router = APIRouter()


@slides_archive_router.get("/slides/archive", response_model=DeckListResponse)
def list_slides_archive(
    course_id: Optional[List[UUID]] = Query(default=None, description="Filter nach LV-IDs"),
    unassigned: bool = Query(default=False, description="Nur Decks ohne LV"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckListResponse:
    return list_user_decks(
        db=db, user_id=current_user.id, course_ids=course_id, unassigned=unassigned
    )


@slides_archive_router.get("/slides/archive/{deck_id}", response_model=DeckDetailResponse)
def get_slides_archive_deck(
    deck_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckDetailResponse:
    return get_deck_with_slides(db=db, deck_id=deck_id, user_id=current_user.id)


@slides_archive_router.put("/slides/archive/{deck_id}", response_model=DeckDetailResponse)
def update_slides_archive_deck(
    deck_id: UUID,
    request: DeckUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckDetailResponse:
    slides_data = [slide.model_dump() for slide in request.slides]
    return modify_deck(db=db, deck_id=deck_id, user_id=current_user.id, slides_data=slides_data)


@slides_archive_router.post("/slides/archive/{deck_id}/slides/regenerate", response_model=SlideDraft)
async def regenerate_slides_archive_slide(
    deck_id: UUID,
    payload: RegenerateSlideRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SlideDraft:
    return await propose_slide_revision(db, deck_id, current_user.id, payload.slide, payload.instruction)


@slides_archive_router.put("/slides/archive/{deck_id}/courses", response_model=DeckCoursesAssignmentResponse)
@slides_archive_router.patch("/slides/archive/{deck_id}/courses", response_model=DeckCoursesAssignmentResponse)
def assign_slides_archive_deck_courses(
    deck_id: UUID,
    payload: DeckCoursesAssignmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckCoursesAssignmentResponse:
    # LV-Zuordnung eines gespeicherten Decks ersetzen (SCRUM-85); leere Liste = keine LV.
    return assign_courses_to_deck(db, current_user.id, deck_id, payload.course_ids)


@slides_archive_router.put("/slides/archive/{deck_id}/title", response_model=RenameResponse)
def rename_slides_archive_deck(
    deck_id: UUID,
    payload: RenameRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RenameResponse:
    return rename_deck(db, deck_id, current_user.id, payload.title)


@slides_archive_router.delete("/slides/archive/{deck_id}", response_model=DeckDeleteResponse)
def delete_slides_archive_deck(
    deck_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DeckDeleteResponse:
    return remove_deck(db=db, deck_id=deck_id, user_id=current_user.id)
