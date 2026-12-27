"""Hochgeladene PDFs bleiben über das Archiv abrufbar: echte Routen und PostgreSQL."""
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pymupdf
import pytest

from app.models.generate_models import GenerateRequest
from app.models.sql_models import GenerationRequest, UploadedDocument
from app.persistence.generation_repo import create_generation_request_db
from app.persistence.slides_repo import create_slide_deck

NAME = "Skript Übung.pdf"


def _pdf(text: str = "Relationale Datenbanken") -> bytes:
    document = pymupdf.open()
    document.new_page().insert_text((72, 72), text)
    return document.tobytes()


def _upload(client, user, content: bytes) -> str | None:
    response = client.post(
        "/api/upload/pdf", files={"file": (NAME, content, "application/pdf")}, headers=user["headers"],
    )
    assert response.status_code == 200, response.text
    return response.json()["document_id"]


def _request(db_session, user, document_id) -> GenerationRequest:
    req = GenerateRequest(topic="Datenbanken", upload_context="Text", upload_document_id=document_id)
    return create_generation_request_db(db_session, req, user["user"].id)


def test_download_returns_the_uploaded_file(client, db_session, two_users):
    content = _pdf()
    request = _request(db_session, two_users[0], _upload(client, two_users[0], content))

    response = client.get(f"/api/archive/{request.id}/document", headers=two_users[0]["headers"])

    assert response.status_code == 200
    assert response.content == content
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"].startswith("attachment;")
    assert response.headers["content-disposition"].endswith("Skript_%C3%9Cbung.pdf")


def test_only_the_owner_gets_an_existing_document(client, db_session, two_users):
    owner, other = two_users
    with_document = _request(db_session, owner, _upload(client, owner, _pdf()))
    without_document = _request(db_session, owner, None)

    for request_id, user in ((with_document.id, other), (without_document.id, owner), (uuid4(), owner)):
        assert client.get(f"/api/archive/{request_id}/document", headers=user["headers"]).status_code == 404
    assert client.get(f"/api/archive/{with_document.id}/document").status_code in (401, 403)


def test_document_of_another_user_is_not_linked(client, db_session, two_users):
    owner, other = two_users
    request = _request(db_session, other, _upload(client, owner, _pdf()))

    assert request.upload_document_id is None


def test_archives_show_the_file_name(client, db_session, two_users, finalized_archive_factory):
    user = two_users[0]
    document_id = UUID(_upload(client, user, _pdf()))
    request_id = finalized_archive_factory(user["user"])["request_id"]
    deck = create_slide_deck(db_session, user_id=user["user"].id, name="Deck", slides_data=[], request_id=request_id)

    def names():
        paths = (f"/api/archive/{request_id}/questions", f"/api/slides/archive/{deck.id}")
        return [client.get(path, headers=user["headers"]).json()["document_name"] for path in paths]

    assert names() == [None, None]
    db_session.get(GenerationRequest, request_id).upload_document_id = document_id
    db_session.flush()
    assert names() == [NAME, NAME]


def test_pdf_without_text_is_not_stored(client, db_session, two_users):
    assert _upload(client, two_users[0], _pdf("")) is None
    assert db_session.query(UploadedDocument).count() == 0


@pytest.mark.parametrize("saved_as", ["questions", "deck", None])
def test_cleanup_keeps_documents_of_saved_content(client, db_session, two_users, finalized_archive_factory, saved_as):
    user = two_users[0]
    old_id = UUID(_upload(client, user, _pdf()))
    if saved_as == "questions":
        request_id = finalized_archive_factory(user["user"])["request_id"]
        db_session.get(GenerationRequest, request_id).upload_document_id = old_id
    else:
        request_id = _request(db_session, user, old_id).id
    if saved_as == "deck":
        create_slide_deck(db_session, user_id=user["user"].id, name="Deck", slides_data=[], request_id=request_id)
    db_session.get(UploadedDocument, old_id).created_at = datetime.now(timezone.utc) - timedelta(days=8)
    db_session.flush()

    recent_id = UUID(_upload(client, user, _pdf()))
    _upload(client, user, _pdf())

    remaining = {row.id for row in db_session.query(UploadedDocument.id)}
    assert recent_id in remaining
    assert (old_id in remaining) == (saved_as is not None)
    assert db_session.query(GenerationRequest.id).filter_by(id=request_id).count() == 1
