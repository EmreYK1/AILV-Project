"""Markierte Archivfragen neu generieren, ersetzen und löschen: mit PostgreSQL, echtem Job Runner und FakeLLMProvider."""
from __future__ import annotations

import json
from uuid import UUID, uuid4

import pytest
from sqlalchemy import select

from app.config import settings
from app.models.job_models import JOB_TYPE_EXTEND_QUESTIONS
from app.models.sql_models import (
    Course, GeneratedQuestion, GenerationRequest, Job, PromptTemplate, Question, QuestionCourse,
)
from app.services.job_runner import run_questions_job
from fakes.fake_llm_provider import FakeLLMProvider


@pytest.fixture
def fake_llm(monkeypatch, db_session):
    fake = FakeLLMProvider()
    monkeypatch.setattr("app.services.batch_runner.create_provider", lambda req: fake)
    db_session.add(PromptTemplate(
        stage="REVISE", language="de",
        template="Anmerkung: {{ instruction }}\nAndere:\n{{ other_questions }}\nFragen:\n{{ questions_raw }}",
    ))
    db_session.flush()
    return fake


@pytest.fixture
def owner(two_users):
    return two_users[0]


@pytest.fixture
def collection(owner, finalized_archive_factory):
    created = finalized_archive_factory(owner["user"], topic="Datenbanken", question_count=3)
    return created["request_id"], created["question_ids"]


def revised(number: int, stem: str, **changes) -> dict:
    return {"number": number, "stem": stem, "choices": ["Richtig", "Falsch"], "correct_index": 0, **changes}


@pytest.fixture
def regenerate(client, db_session, db_session_factory, owner, monkeypatch, fake_llm):
    async def run(request_id: UUID, question_ids: list[UUID], responses: list, instruction: str | None = None) -> Job:
        calls: list[tuple] = []
        monkeypatch.setattr("app.api.routes_archive_extend.run_questions_job", lambda *args: calls.append(args))
        for response in responses:
            fake_llm.add_response(json.dumps(response))
        started = client.post(
            f"/api/archive/{request_id}/questions/regenerate", headers=owner["headers"],
            json={"question_ids": [str(question_id) for question_id in question_ids], "instruction": instruction},
        )
        assert started.status_code == 202, started.text
        db_session.close()
        await run_questions_job(*calls[0], session_factory=db_session_factory)
        db_session.expire_all()
        return db_session.get(Job, UUID(started.json()["job_id"]))

    return run


def load_drafts(client, owner, request_id) -> dict:
    response = client.get(f"/api/archive/{request_id}/drafts", headers=owner["headers"])
    assert response.status_code == 200, response.text
    return response.json()


def questions_of(db_session, request_id) -> dict[UUID, Question]:
    db_session.expire_all()
    return {q.id: q for q in db_session.scalars(select(Question).where(Question.request_id == request_id))}


async def test_note_reaches_the_model_and_drafts_name_their_question(
    client, owner, collection, regenerate, fake_llm, db_session,
):
    request_id, question_ids = collection
    stems = {question_id: q.stem for question_id, q in questions_of(db_session, request_id).items()}

    job = await regenerate(
        request_id, question_ids[:2], [[revised(1, "Neu eins?"), revised(2, "Neu zwei?")]], "  Zu oberflächlich  ",
    )

    assert job.status == "completed", job.error_message
    assert fake_llm.call_count == 1
    assert "Anmerkung: Zu oberflächlich\n" in fake_llm.prompts[0]
    assert f"Andere:\n- {stems[question_ids[2]]}\nFragen:" in fake_llm.prompts[0]

    response = load_drafts(client, owner, request_id)
    assert response["unrevised_count"] == 0
    assert {d["question"] for d in response["drafts"]} == {"Neu eins?", "Neu zwei?"}
    assert {UUID(d["target_question"]["id"]) for d in response["drafts"]} == set(question_ids[:2])
    for draft in response["drafts"]:
        assert draft["target_question"]["question"] == stems[UUID(draft["target_question"]["id"])]
    assert set(questions_of(db_session, request_id)) == set(question_ids)


async def test_large_selection_runs_in_packages(client, owner, collection, regenerate, fake_llm, monkeypatch):
    monkeypatch.setattr(settings, "question_batch_size", 2)
    request_id, question_ids = collection

    job = await regenerate(
        request_id, question_ids, [[revised(1, "Neu eins?"), revised(2, "Neu zwei?")], [revised(1, "Neu drei?")]],
    )

    assert (job.status, job.batch_total) == ("completed", 2)
    assert "- Neu eins?" in fake_llm.prompts[1]
    assert len(load_drafts(client, owner, request_id)["drafts"]) == 3


async def test_questions_without_usable_version_are_counted(client, owner, collection, regenerate):
    request_id, question_ids = collection

    job = await regenerate(request_id, question_ids[:2], [[revised(1, "Neu eins?")], [], []])

    assert job.status == "completed"
    response = load_drafts(client, owner, request_id)
    assert (len(response["drafts"]), response["unrevised_count"]) == (1, 1)


async def test_failed_revision_leaves_collection_unchanged(client, owner, collection, regenerate, db_session):
    request_id, question_ids = collection

    job = await regenerate(request_id, question_ids[:1], [[], [], []])

    assert job.status == "failed"
    assert "kein brauchbares Ergebnis" in job.error_message
    assert load_drafts(client, owner, request_id)["drafts"] == []
    assert len(questions_of(db_session, request_id)) == 3


@pytest.mark.parametrize(("instruction", "duplicate"), [(None, "original"), ("Antworten zu leicht", None)])
async def test_same_text_is_only_a_duplicate_without_note(
    client, owner, collection, regenerate, db_session, instruction, duplicate,
):
    request_id, question_ids = collection
    stem = questions_of(db_session, request_id)[question_ids[0]].stem

    await regenerate(request_id, question_ids[:1], [[revised(1, stem)]], instruction)

    found = load_drafts(client, owner, request_id)["drafts"][0]["duplicate_of"]
    assert (found and found["kind"]) == duplicate


async def test_replace_keeps_edits_identity_and_courses(client, owner, collection, regenerate, db_session):
    request_id, question_ids = collection
    course = Course(user_id=owner["user"].id, name="Datenbanksysteme")
    db_session.add(course)
    db_session.flush()
    course_id = course.id
    db_session.add(QuestionCourse(question_id=question_ids[0], course_id=course_id))
    db_session.flush()
    await regenerate(
        request_id, question_ids[:2],
        [[
            revised(1, "Neu eins?"),
            {"number": 2, "type": "SHORT_ANSWER", "difficulty": "hard", "stem": "Neu zwei?", "answer": "SQL"},
        ]],
        "Die zweite als Kurzantwort",
    )
    response = load_drafts(client, owner, request_id)
    drafts = {UUID(d["target_question"]["id"]): d for d in response["drafts"]}
    short_id = next(question_id for question_id, d in drafts.items() if d["type"] == "SHORT_ANSWER")
    edited_id = next(question_id for question_id in drafts if question_id != short_id)
    assert drafts[question_ids[0]]["target_question"]["course_ids"] == [str(course_id)]

    replaced = client.post(
        f"/api/archive/{request_id}/drafts/replace", headers=owner["headers"],
        json={
            "generated_question_ids": [d["id"] for d in response["drafts"]],
            "changes": [{"generated_question_id": drafts[edited_id]["id"], "stem": "Von Hand verbessert?"}],
        },
    )

    assert replaced.status_code == 200, replaced.text
    assert replaced.json()["replaced_count"] == 2
    questions = questions_of(db_session, request_id)
    assert set(questions) == set(question_ids)
    assert questions[edited_id].stem == "Von Hand verbessert?"
    short = questions[short_id]
    assert (short.type, short.difficulty, short.answer, short.choices) == ("SHORT_ANSWER", "hard", "SQL", None)
    assert db_session.scalars(
        select(QuestionCourse.course_id).where(QuestionCourse.question_id == question_ids[0])
    ).all() == [course_id]
    assert load_drafts(client, owner, request_id)["drafts"] == []


async def test_edited_replacement_loses_its_fact_check(client, owner, collection, regenerate, db_session):
    request_id, question_ids = collection
    await regenerate(request_id, question_ids[:1], [[revised(1, "Neu?")]])
    draft = db_session.scalars(select(GeneratedQuestion).where(GeneratedQuestion.request_id == request_id)).one()
    draft.fact_check = {"status": "supported", "evidence": ["Zitat"], "note": None}
    draft_id = str(draft.id)
    db_session.commit()

    replaced = client.post(
        f"/api/archive/{request_id}/drafts/replace", headers=owner["headers"],
        json={
            "generated_question_ids": [draft_id],
            "changes": [{"generated_question_id": draft_id, "stem": "Geändert?"}],
        },
    )

    assert replaced.status_code == 200, replaced.text
    assert questions_of(db_session, request_id)[question_ids[0]].fact_check["status"] == "not_checked"


async def test_invalid_edit_replaces_nothing(client, owner, collection, regenerate, db_session):
    request_id, question_ids = collection
    stems = {question_id: q.stem for question_id, q in questions_of(db_session, request_id).items()}
    await regenerate(request_id, question_ids[:2], [[revised(1, "Neu eins?"), revised(2, "Neu zwei?")]])
    ids = [d["id"] for d in load_drafts(client, owner, request_id)["drafts"]]
    db_session.commit()

    response = client.post(
        f"/api/archive/{request_id}/drafts/replace", headers=owner["headers"],
        json={"generated_question_ids": ids, "changes": [{"generated_question_id": ids[1], "stem": " "}]},
    )

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "question_invalid"
    assert {question_id: q.stem for question_id, q in questions_of(db_session, request_id).items()} == stems
    assert len(load_drafts(client, owner, request_id)["drafts"]) == 2


async def test_alternative_of_a_deleted_question_can_only_be_added(
    client, owner, collection, regenerate, db_session,
):
    request_id, question_ids = collection
    await regenerate(request_id, question_ids[:1], [[revised(1, "Neu?")]])
    db_session.commit()

    deleted = client.post(
        f"/api/archive/{request_id}/questions/delete", headers=owner["headers"],
        json={"question_ids": [str(question_ids[0])]},
    )
    assert deleted.status_code == 200, deleted.text
    db_session.commit()

    draft = load_drafts(client, owner, request_id)["drafts"][0]
    assert draft["target_question"] is None
    selection = {"generated_question_ids": [draft["id"]]}
    path = f"/api/archive/{request_id}/drafts"
    assert client.post(f"{path}/replace", headers=owner["headers"], json=selection).status_code == 409
    assert client.post(f"{path}/accept", headers=owner["headers"], json=selection).status_code == 200


def test_regenerate_rejects_questions_of_another_collection(
    client, owner, collection, finalized_archive_factory, db_session,
):
    request_id, question_ids = collection
    other = finalized_archive_factory(owner["user"])["question_ids"][0]
    db_session.commit()

    response = client.post(
        f"/api/archive/{request_id}/questions/regenerate", headers=owner["headers"],
        json={"question_ids": [str(question_ids[0]), str(other)]},
    )

    assert response.status_code == 404
    assert db_session.scalars(select(Job)).all() == []


@pytest.mark.parametrize("body", [
    {"question_ids": []},
    {"question_ids": ["00000000-0000-0000-0000-000000000001"] * 2},
    {"question_ids": [str(uuid4()) for _ in range(301)]},
    {"question_ids": ["00000000-0000-0000-0000-000000000001"], "instruction": "x" * 2001},
])
def test_regenerate_rejects_invalid_selection(client, owner, collection, body):
    response = client.post(
        f"/api/archive/{collection[0]}/questions/regenerate", headers=owner["headers"], json=body,
    )
    assert response.status_code == 422


def test_delete_removes_only_selected_questions(client, owner, collection, db_session):
    request_id, question_ids = collection

    response = client.post(
        f"/api/archive/{request_id}/questions/delete", headers=owner["headers"],
        json={"question_ids": [str(question_id) for question_id in question_ids[:2]]},
    )

    assert response.status_code == 200, response.text
    assert response.json() == {"request_id": str(request_id), "deleted_count": 2, "collection_deleted": False}
    assert set(questions_of(db_session, request_id)) == {question_ids[2]}


def test_deleting_all_questions_deletes_the_collection(client, owner, collection, db_session):
    request_id, question_ids = collection

    response = client.post(
        f"/api/archive/{request_id}/questions/delete", headers=owner["headers"],
        json={"question_ids": [str(question_id) for question_id in question_ids]},
    )

    assert response.json()["collection_deleted"] is True
    db_session.expire_all()
    assert db_session.get(GenerationRequest, request_id) is None


def test_delete_with_unknown_question_deletes_nothing(client, owner, collection, db_session):
    request_id, question_ids = collection
    db_session.commit()

    response = client.post(
        f"/api/archive/{request_id}/questions/delete", headers=owner["headers"],
        json={"question_ids": [str(question_ids[0]), str(uuid4())]},
    )

    assert response.status_code == 404
    assert len(questions_of(db_session, request_id)) == 3


def test_delete_waits_for_running_extension(client, owner, collection, db_session):
    request_id, question_ids = collection
    db_session.add(Job(
        user_id=owner["user"].id, job_type=JOB_TYPE_EXTEND_QUESTIONS, status="running",
        request_data={"existing_request_id": str(request_id)},
    ))
    db_session.commit()

    response = client.post(
        f"/api/archive/{request_id}/questions/delete", headers=owner["headers"],
        json={"question_ids": [str(question_ids[0])]},
    )

    assert response.status_code == 409
    assert len(questions_of(db_session, request_id)) == 3
