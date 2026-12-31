# backend/app/api/routes_archive_export.py
# Export-Endpunkte für archivierte Fragen (PDF, später XML und PPTX)

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..core.auth_utils import get_current_user
from ..db import get_db
from ..models.sql_models import User, SlideDeck, GenerationRequest
from ..persistence.archive_repo import get_archive_questions
from ..services.context_upload.document_service import load_request_document
from ..services.moodle_export_service import build_moodle_xml
from ..services.pdf_export_service import build_questions_pdf, build_questions_pdf_exam
from ..services.pptx_export_service import build_slides_pptx
from .export_response import file_download

router = APIRouter()


# Hochgeladenes PDF, gilt für Fragen und Folien
@router.get("/archive/{request_id}/document")
def download_archive_document(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    document = load_request_document(db, request_id, current_user.id)
    name = document.filename
    topic = name[:-4] if name.lower().endswith(".pdf") else name
    return file_download(document.content, "application/pdf", topic, ".pdf")


@router.get("/archive/{request_id}/export/pdf")
def export_archive_pdf(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    # Archiv-Eintrag laden und Ownership prüfen
    generation_request, questions = get_archive_questions(db, request_id)

    if not generation_request:
        raise HTTPException(status_code=404, detail="Archiv-Eintrag nicht gefunden.")

    if generation_request.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Zugriff verweigert.")

    if not questions:
        raise HTTPException(status_code=422, detail="Keine Fragen in diesem Archiv-Eintrag.")

    # SQL-Objekte in dicts umwandeln, die build_questions_pdf erwartet
    questions_dicts = [
        {
            "stem": q.stem or "",
            "type": q.type or "",
            "difficulty": q.difficulty or "",
            "choices": q.choices,
            "correct_index": q.correct_index,
            "correct_indices": q.correct_indices,
            "answer": q.answer,
            "rationale": q.rationale,
        }
        for q in questions
    ]

    topic = generation_request.display_title or "Fragen"
    pdf_bytes = build_questions_pdf(questions=questions_dicts, topic=topic)

    return file_download(pdf_bytes, "application/pdf", topic, "_fragen.pdf")


@router.get("/archive/{request_id}/export/pdf/exam")
def export_archive_pdf_exam(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    """Klausur-PDF aus dem Archiv: nur Fragen und Antwortoptionen, ohne Lösungen und Begründungen."""
    generation_request, questions = get_archive_questions(db, request_id)

    if not generation_request:
        raise HTTPException(status_code=404, detail="Archiv-Eintrag nicht gefunden.")

    if generation_request.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Zugriff verweigert.")

    if not questions:
        raise HTTPException(status_code=422, detail="Keine Fragen in diesem Archiv-Eintrag.")

    questions_dicts = [
        {
            "stem": q.stem or "",
            "type": q.type or "",
            "difficulty": q.difficulty or "",
            "choices": q.choices,
            "correct_index": q.correct_index,
            "correct_indices": q.correct_indices,
            "answer": q.answer,
            "rationale": q.rationale,
        }
        for q in questions
    ]

    topic = generation_request.display_title or "Fragen"
    pdf_bytes = build_questions_pdf_exam(questions=questions_dicts, topic=topic)

    return file_download(pdf_bytes, "application/pdf", topic, "_klausur.pdf")


@router.get("/archive/{request_id}/export/xml")
@router.get("/archive/{request_id}/export/moodle")
def export_archive_xml(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    generation_request, questions = get_archive_questions(db, request_id)

    if not generation_request:
        raise HTTPException(status_code=404, detail="Archiv-Eintrag nicht gefunden.")

    if generation_request.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Zugriff verweigert.")

    if not questions:
        raise HTTPException(status_code=422, detail="Keine Fragen in diesem Archiv-Eintrag.")

    questions_dicts = [
        {
            "stem": q.stem or "",
            "type": q.type or "",
            "difficulty": q.difficulty or "",
            "choices": q.choices,
            "correct_index": q.correct_index,
            "correct_indices": q.correct_indices,
            "answer": q.answer,
            "rationale": q.rationale,
        }
        for q in questions
    ]

    topic = generation_request.display_title or "Fragen"
    xml_str = build_moodle_xml(questions=questions_dicts, topic=topic)
    xml_bytes = xml_str.encode("utf-8")

    return file_download(xml_bytes, "application/xml", topic, "_moodle.xml")


@router.get("/archive/{request_id}/export/pptx")
def export_archive_pptx(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> StreamingResponse:
    # Versuchen, den GenerationRequest zu laden
    generation_request = db.query(GenerationRequest).filter(GenerationRequest.id == request_id).first()
    
    if not generation_request:
        # Fallback: Vielleicht ist request_id direkt eine SlideDeck ID?
        deck = db.query(SlideDeck).filter(SlideDeck.id == request_id).first()
        if not deck:
            raise HTTPException(status_code=404, detail="Archiv-Eintrag oder Folien-Deck nicht gefunden.")
        if deck.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Zugriff verweigert.")
    else:
        if generation_request.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Zugriff verweigert.")
        # SlideDeck für diesen GenerationRequest suchen
        deck = db.query(SlideDeck).filter(SlideDeck.request_id == request_id).first()

    if not deck:
        raise HTTPException(status_code=404, detail="Keine Folien für diesen Archiv-Eintrag gefunden.")

    slides_dicts = [
        {
            "position": s.position,
            "slide_type": s.slide_type or "content",
            "title": s.title or "",
            "bullets": s.bullets or [],
            "body_text": s.body_text,
            "examples": s.examples or [],
            "layout": s.layout,
            "columns": s.columns or [],
            "notes": s.notes,
        }
        for s in deck.slides
    ]

    pptx_bytes = build_slides_pptx(slides=slides_dicts, topic=deck.name)

    return file_download(
        pptx_bytes,
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        deck.name,
        "_folien.pptx",
    )

