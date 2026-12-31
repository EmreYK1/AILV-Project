"""Ungültige Eingaben ergeben 4xx und verändern keine Daten."""
import pytest

from app.models.generate_models import MAX_CONTEXT_TEXT_LENGTH, MAX_CUSTOM_PROMPT_LENGTH, GenerateRequest
from app.models.slides_models import SlidesGenerateRequest
from app.models.sql_models import GeneratedQuestion, Job, PromptEntry, Question, Slide, SlideDeck
from app.persistence import course_repo


@pytest.fixture
def draft(db_session, test_generation_request):
    prompt = PromptEntry(request_id=test_generation_request.id, stage="IMPROVE", prompt_text="Prompt")
    db_session.add(prompt)
    db_session.flush()
    question = GeneratedQuestion(
        request_id=test_generation_request.id, prompt_id=prompt.id, stage="IMPROVE", type="SCQ",
        difficulty="easy", stem="Was ist SQL?", choices=["Eine Sprache", "Ein Tier"], correct_index=0,
    )
    db_session.add(question)
    db_session.commit()
    return question


INVALID_EDITS = [
    {"type": "ESSAY"},
    {"difficulty": "extrem"},
    {"stem": "  "},
    {"choices": ["Eine Sprache", ""]},
    {"choices": ["Eine Sprache"]},
    {"correct_index": 2},
    {"correct_index": -1},
    {"type": "MCQ", "correct_indices": [0, 7]},
]


def _finalize(client, headers, draft, questions):
    return client.post(
        "/api/finalize", json={"request_id": str(draft.request_id), "questions": questions}, headers=headers,
    )


@pytest.mark.parametrize("edit", INVALID_EDITS)
def test_finalize_rejects_invalid_question_and_keeps_drafts(
    client, db_session, test_user, auth_headers, draft, edit,
):
    response = _finalize(
        client, auth_headers(test_user), draft, [{"generated_question_id": str(draft.id), **edit}],
    )

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "question_invalid"
    assert db_session.query(GeneratedQuestion).count() == 1
    assert db_session.query(Question).count() == 0


@pytest.mark.parametrize("questions", [
    [], [{"generated_question_id": "00000000-0000-0000-0000-000000000000"}],
])
def test_finalize_without_known_question_keeps_drafts(
    client, db_session, test_user, auth_headers, draft, questions,
):
    response = _finalize(client, auth_headers(test_user), draft, questions)

    assert response.status_code == 422
    assert db_session.query(GeneratedQuestion).count() == 1


@pytest.mark.parametrize("edit", INVALID_EDITS)
def test_accepting_drafts_uses_the_same_rules(client, db_session, test_user, auth_headers, draft, edit):
    draft_id = str(draft.id)
    response = client.post(
        f"/api/archive/{draft.request_id}/drafts/accept",
        json={
            "generated_question_ids": [draft_id],
            "changes": [{"generated_question_id": draft_id, **edit}],
        },
        headers=auth_headers(test_user),
    )

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "question_invalid"
    assert db_session.query(GeneratedQuestion).count() == 1


@pytest.mark.parametrize("change", [
    {"question": " "}, {"difficulty": "extrem"}, {"choices": ["Nur eine"]}, {"correct_index": -1},
])
def test_archive_update_uses_the_same_rules(
    client, test_user, auth_headers, finalized_archive_factory, change,
):
    archive = finalized_archive_factory(test_user)
    update = {
        "id": str(archive["question_ids"][0]), "question": "Was ist SQL?", "difficulty": "easy",
        "choices": ["Eine Sprache", "Ein Tier"], "correct_index": 0, **change,
    }

    response = client.put(
        f"/api/archive/{archive['request_id']}/questions", json={"questions": [update]},
        headers=auth_headers(test_user),
    )

    assert response.status_code == 400


@pytest.mark.parametrize("change", [
    {"topic": "     "},
    {"topic": "Daten\x00banken"},
    {"difficulty_distribution": {"easy": 150, "medium": -50, "hard": 0}},
    {"upload_context": "x" * 50_001},
    {"count": 301},
])
def test_generate_rejects_invalid_request_without_job(
    client, db_session, test_user, auth_headers, request_data, change,
):
    response = client.post(
        "/api/generate", json={**request_data, **change}, headers=auth_headers(test_user),
    )

    assert response.status_code == 422
    assert db_session.query(Job).count() == 0


def test_nul_character_is_rejected_in_query_but_its_spelling_is_allowed(client, test_user, auth_headers):
    headers = auth_headers(test_user)

    assert client.get("/api/archive/topics", params={"q": "a\x00b"}, headers=headers).status_code == 422
    response = client.post("/api/courses", json={"name": r"Escape \u0000"}, headers=headers)
    assert response.status_code == 201
    assert response.json()["name"] == r"Escape \u0000"


@pytest.mark.parametrize("name, status", [("x" * 255, 200), ("x" * 256, 422), ("    ", 422)])
def test_deck_name_length(client, test_user, auth_headers, db_session, name, status):
    from app.persistence.generation_repo import create_generation_request_db
    from app.models.generate_models import GenerateRequest
    from app.models.sql_models import GeneratedSlide

    request = create_generation_request_db(
        db_session, GenerateRequest(topic="Datenbanken", count=1), test_user.id,
        request_type="slides", slide_count=5,
    )
    prompt = PromptEntry(request_id=request.id, stage="SLIDES_IMPROVE", prompt_text="Prompt")
    db_session.add(prompt)
    db_session.flush()
    db_session.add(GeneratedSlide(
        request_id=request.id, prompt_id=prompt.id, stage="SLIDES_IMPROVE", position=1,
        slide_type="title", title="SQL", bullets=["Einführung"],
    ))
    db_session.commit()

    response = client.post(
        "/api/slides/finalize", json={"request_id": str(request.id), "name": name},
        headers=auth_headers(test_user),
    )

    assert response.status_code == status


@pytest.mark.parametrize("positions", [[], [1, 1]])
def test_invalid_deck_update_keeps_slides(client, db_session, test_user, auth_headers, positions):
    deck = SlideDeck(user_id=test_user.id, name="Deck")
    deck.slides = [Slide(position=1, title="Bleibt erhalten")]
    db_session.add(deck)
    db_session.commit()

    response = client.put(
        f"/api/slides/archive/{deck.id}",
        json={"slides": [{"position": position, "title": "Neu"} for position in positions]},
        headers=auth_headers(test_user),
    )

    assert response.status_code == 422
    assert [slide.title for slide in db_session.query(Slide)] == ["Bleibt erhalten"]


@pytest.mark.parametrize("query, expected", [
    ("%", ["100% SQL"]), ("_", ["snake_case"]), ("CASE", ["snake_case"]), ("/", []),
])
def test_archive_search_treats_wildcards_as_text(
    client, test_user, auth_headers, finalized_archive_factory, query, expected,
):
    for topic in ("100% SQL", "snake_case", "Normalformen"):
        finalized_archive_factory(test_user, topic=topic)

    response = client.get("/api/archive/topics", params={"q": query}, headers=auth_headers(test_user))

    assert [topic["topic"] for topic in response.json()["topics"]] == expected


@pytest.mark.parametrize("rename", [False, True])
def test_course_name_taken_by_parallel_request_returns_conflict(
    client, test_user, auth_headers, monkeypatch, rename,
):
    headers = auth_headers(test_user)
    client.post("/api/courses", json={"name": "Datenbanken"}, headers=headers)
    other = client.post("/api/courses", json={"name": "Netzwerke"}, headers=headers).json()
    # Beide Anfragen haben die Namensprüfung schon hinter sich.
    monkeypatch.setattr(course_repo, "get_course_by_name_and_user", lambda *args, **kwargs: None)

    if rename:
        response = client.put(f"/api/courses/{other['id']}", json={"name": "datenbanken"}, headers=headers)
    else:
        response = client.post("/api/courses", json={"name": "datenbanken"}, headers=headers)

    assert response.status_code == 409


@pytest.mark.parametrize("size, code", [
    (20 * 1024 * 1024, "upload_invalid_type"),
    (20 * 1024 * 1024 + 1, "upload_file_too_large"),
])
def test_upload_size_is_checked_before_the_content(client, test_user, auth_headers, size, code):
    response = client.post(
        "/api/upload/pdf", files={"file": ("folien.pdf", b"x" * size, "application/pdf")},
        headers=auth_headers(test_user),
    )

    assert response.status_code == 422
    assert response.json()["error"] == code


def test_upload_returns_text_of_a_pdf(client, test_user, auth_headers):
    import pymupdf

    document = pymupdf.open()
    document.new_page().insert_text((72, 72), "Relationale Datenbanken")

    response = client.post(
        "/api/upload/pdf", files={"file": ("folien.pdf", document.tobytes(), "application/pdf")},
        headers=auth_headers(test_user),
    )

    assert response.status_code == 200
    assert response.json()["extracted_text"] == "Relationale Datenbanken"


@pytest.mark.parametrize("length, status", [(MAX_CONTEXT_TEXT_LENGTH, 200), (MAX_CONTEXT_TEXT_LENGTH + 1, 422)])
def test_pdf_with_too_much_text_is_rejected_instead_of_shortened(client, test_user, auth_headers, length, status):
    import pymupdf

    document = pymupdf.open()
    # Jeder Zeilenumbruch zählt als ein Leerzeichen, 99 Buchstaben ergeben also 100 Zeichen.
    lines = ["x" * 99] * (length // 100 - 1) + ["x" * (100 + length % 100)]
    for start in range(0, len(lines), 25):
        document.new_page(width=900).insert_text((20, 40), lines[start:start + 25])

    response = client.post(
        "/api/upload/pdf", files={"file": ("skript.pdf", document.tobytes(), "application/pdf")},
        headers=auth_headers(test_user),
    )

    assert response.status_code == status
    if status == 200:
        assert response.json()["char_count"] == length
    else:
        assert response.json()["error"] == "upload_text_too_long"


@pytest.mark.parametrize("path, stage", [("/api/generate", "CONTENT"), ("/api/slides/generate", "SLIDES_CONTENT")])
def test_too_long_custom_prompt_starts_no_job(client, db_session, test_user, auth_headers, path, stage):
    response = client.post(
        path,
        json={"topic": "Datenbanken", "custom_prompts": {stage: "x" * (MAX_CUSTOM_PROMPT_LENGTH + 1)}},
        headers=auth_headers(test_user),
    )

    assert response.status_code == 422
    assert db_session.query(Job).count() == 0


@pytest.mark.parametrize("request_model", [GenerateRequest, SlidesGenerateRequest])
def test_custom_prompt_with_maximum_length_is_accepted(request_model):
    prompt = "x" * MAX_CUSTOM_PROMPT_LENGTH

    request = request_model(topic="Datenbanken", custom_prompts={"CONTENT": prompt})

    assert request.custom_prompts == {"CONTENT": prompt}
