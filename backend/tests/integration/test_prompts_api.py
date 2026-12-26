import pytest

from app.models.sql_models import PromptTemplate


@pytest.fixture
def slides_templates(db_session):
    db_session.add_all([
        PromptTemplate(stage="SLIDES_OUTLINE", language="de", template="Gliederung"),
        PromptTemplate(stage="SLIDES_CONTENT", language="de", template="Modus: {{ content_mode }}"),
        PromptTemplate(stage="SLIDES_IMPROVE", language="de", template="Modus: {{ content_mode }}"),
    ])
    db_session.flush()


@pytest.mark.parametrize("extra, expected", [
    ({}, "Modus: bullets"),
    ({"content_mode": "bullets"}, "Modus: bullets"),
    ({"content_mode": "freetext"}, "Modus: freetext"),
])
def test_slides_preview_uses_the_selected_content_mode(client, two_users, slides_templates, extra, expected):
    response = client.post(
        "/api/prompts/preview",
        json={"topic": "Datenbanken", "language": "de", "request_type": "slides", **extra},
        headers=two_users[0]["headers"],
    )

    assert response.status_code == 200
    prompts = {prompt["stage"]: prompt["prompt_text"] for prompt in response.json()["prompts"]}
    assert prompts["SLIDES_CONTENT"] == prompts["SLIDES_IMPROVE"] == expected


def test_slides_preview_rejects_unknown_content_mode(client, two_users):
    response = client.post(
        "/api/prompts/preview",
        json={"topic": "Datenbanken", "language": "de", "request_type": "slides", "content_mode": "tabelle"},
        headers=two_users[0]["headers"],
    )

    assert response.status_code == 422
