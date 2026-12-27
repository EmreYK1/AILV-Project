"""Einzelne Folie neu generieren: echte Route und PostgreSQL, KI durch FakeLLMProvider ersetzt."""
import json
from uuid import uuid4

import pytest

from app.models.sql_models import GenerationRequest, PromptTemplate
from app.persistence.slides_repo import create_slide_deck
from fakes.fake_llm_provider import FakeLLMProvider

NOTES = "Wort " * 60
SLIDES = [
    {"position": 1, "slide_type": "title", "title": "Datenbanken", "bullets": ["Warum Indizes?"], "notes": "Geheime Notiz"},
    {"position": 2, "slide_type": "content", "title": "Indizes", "bullets": ["Alt"], "layout": "bullets", "notes": NOTES},
]
NEW = {
    "layout": "bullets", "title": "Neue Fassung", "notes": NOTES, "examples": [],
    "bullets": ["Belegt eigene Datenseiten", "Wächst mit der Tabelle", "Muss gepflegt werden"],
}


@pytest.fixture
def fake_llm(monkeypatch, db_session):
    fake = FakeLLMProvider()
    monkeypatch.setattr("app.services.llm_client.get_default_llm_provider", lambda: fake)
    db_session.add(PromptTemplate(
        stage="SLIDES_REVISE", language="de",
        template="Anmerkung: {{ instruction }}\nAndere: {{ other_slides }}\nFolie: {{ slide_raw }}",
    ))
    db_session.flush()
    return fake


@pytest.fixture
def deck(db_session, two_users):
    user = two_users[0]["user"]
    request = GenerationRequest(
        user_id=user.id, topic="Datenbanken", language="de", count=1, types=["SCQ"], request_type="slides", slide_count=5,
    )
    db_session.add(request)
    db_session.flush()
    return create_slide_deck(db_session, user_id=user.id, name="Deck", slides_data=SLIDES, request_id=request.id)


def _regenerate(client, user, deck_id, **body):
    slide = {**SLIDES[1], "title": "Noch nicht gespeichert"}
    return client.post(
        f"/api/slides/archive/{deck_id}/slides/regenerate", json={"slide": slide, **body}, headers=user["headers"],
    )


def test_proposes_a_new_version_without_saving_it(client, two_users, deck, fake_llm):
    fake_llm.add_response(json.dumps(NEW))

    res = _regenerate(client, two_users[0], deck.id, instruction="  Mehr Praxis ")

    assert res.status_code == 200, res.text
    assert (res.json()["position"], res.json()["title"]) == (2, "Neue Fassung")
    prompt = fake_llm.last_prompt()
    assert "Anmerkung: Mehr Praxis\n" in prompt
    assert "Noch nicht gespeichert" in prompt
    assert "Warum Indizes?" in prompt
    assert "Geheime Notiz" not in prompt
    saved = client.get(f"/api/slides/archive/{deck.id}", headers=two_users[0]["headers"]).json()["slides"]
    assert [slide["title"] for slide in saved] == ["Datenbanken", "Indizes"]


def test_foreign_and_unknown_decks_are_not_found(client, two_users, deck, fake_llm):
    assert _regenerate(client, two_users[1], deck.id).status_code == 404
    assert _regenerate(client, two_users[0], uuid4()).status_code == 404
    assert fake_llm.call_count == 0


def test_deck_without_generation_request_is_rejected(client, db_session, two_users, deck, fake_llm):
    deck.request_id = None
    db_session.commit()

    assert _regenerate(client, two_users[0], deck.id).status_code == 409
    assert fake_llm.call_count == 0


def test_too_long_note_is_rejected(client, two_users, deck, fake_llm):
    assert _regenerate(client, two_users[0], deck.id, instruction="x" * 2001).status_code == 422
