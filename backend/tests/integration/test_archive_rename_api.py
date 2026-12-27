from urllib.parse import unquote
from uuid import uuid4

import pytest

from app.models.sql_models import GenerationRequest, SlideDeck
from app.persistence.slides_repo import create_slide_deck


@pytest.fixture
def collection_id(two_users, finalized_archive_factory):
    return finalized_archive_factory(two_users[0]["user"], topic="Datenbanken")["request_id"]


@pytest.fixture
def deck_id(db_session, two_users):
    return create_slide_deck(
        db_session, user_id=two_users[0]["user"].id, name="Datenbanken",
        slides_data=[{"position": 1, "title": "Titel", "bullets": ["a"]}],
    ).id


def _topics(client, owner, **params):
    response = client.get("/api/archive/topics", params=params, headers=owner["headers"])
    return [topic["topic"] for topic in response.json()["topics"]]


def test_renamed_collection_shows_its_title_and_keeps_the_topic_for_the_ai(
    client, db_session, two_users, collection_id,
):
    owner = two_users[0]

    response = client.put(
        f"/api/archive/{collection_id}/title", json={"title": "  Prüfung WS26 "}, headers=owner["headers"],
    )

    assert response.status_code == 200
    assert response.json() == {"title": "Prüfung WS26"}
    assert _topics(client, owner) == ["Prüfung WS26"]
    questions = client.get(f"/api/archive/{collection_id}/questions", headers=owner["headers"]).json()
    assert questions["topic"] == "Prüfung WS26"
    export = client.get(f"/api/archive/{collection_id}/export/moodle", headers=owner["headers"])
    assert "Prüfung_WS26" in unquote(export.headers["content-disposition"])

    parameters = client.get(f"/api/archive/{collection_id}/generate-more/parameters", headers=owner["headers"])
    assert parameters.json()["topic"] == "Datenbanken"
    db_session.expire_all()
    assert db_session.get(GenerationRequest, collection_id).topic == "Datenbanken"


def test_search_finds_a_collection_by_the_title_shown(client, two_users, collection_id):
    owner = two_users[0]
    assert _topics(client, owner, q="datenbanken") == ["Datenbanken"]

    client.put(f"/api/archive/{collection_id}/title", json={"title": "Prüfung WS26"}, headers=owner["headers"])

    assert _topics(client, owner, q="ws26") == ["Prüfung WS26"]
    assert _topics(client, owner, q="datenbanken") == []


def test_renamed_deck_keeps_its_slides(client, db_session, two_users, deck_id):
    owner = two_users[0]

    response = client.put(
        f"/api/slides/archive/{deck_id}/title", json={"title": "Vorlesung 1"}, headers=owner["headers"],
    )

    assert response.status_code == 200
    assert response.json() == {"title": "Vorlesung 1"}
    deck = client.get(f"/api/slides/archive/{deck_id}", headers=owner["headers"]).json()
    assert deck["name"] == "Vorlesung 1"
    assert len(deck["slides"]) == 1


@pytest.mark.parametrize("title", ["", "  a ", "x" * 256])
def test_invalid_titles_are_rejected(client, two_users, collection_id, deck_id, title):
    for url in (f"/api/archive/{collection_id}/title", f"/api/slides/archive/{deck_id}/title"):
        assert client.put(url, json={"title": title}, headers=two_users[0]["headers"]).status_code == 422


def test_other_users_cannot_rename(client, db_session, two_users, collection_id, deck_id):
    headers = two_users[1]["headers"]
    payload = {"title": "Übernommen"}

    assert client.put(f"/api/archive/{collection_id}/title", json=payload, headers=headers).status_code == 403
    assert client.put(f"/api/slides/archive/{deck_id}/title", json=payload, headers=headers).status_code == 404
    db_session.expire_all()
    assert db_session.get(GenerationRequest, collection_id).title is None
    assert db_session.get(SlideDeck, deck_id).name == "Datenbanken"


def test_unknown_entries_return_404(client, two_users):
    for url in (f"/api/archive/{uuid4()}/title", f"/api/slides/archive/{uuid4()}/title"):
        assert client.put(url, json={"title": "Neu"}, headers=two_users[0]["headers"]).status_code == 404
