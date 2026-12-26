"""Stufe DEDUPLICATE: ein Aufruf über alle Fragen liefert Ersatz für die doppelten."""

import json
from uuid import uuid4

import pytest

from app.core.exceptions import LLMAPIError, PromptTemplateNotFound
from app.models.generate_models import GenerateRequest
from app.services.generation.duplicate_service import generate_duplicate_replacements
from fakes.fake_stage_runner import FakeStageRunner

QUESTIONS = [
    {"id": "a", "type": "SCQ", "difficulty": "easy", "question": "Wo läuft der Calvin-Zyklus ab?",
     "choices": ["Thylakoid", "Stroma"], "correct_index": 1, "correct_indices": None, "answer": None},
    {"id": "b", "type": "MCQ", "difficulty": "hard", "question": "Welche Stoffe entstehen in der Lichtreaktion?",
     "choices": ["ATP", "NADPH", "Glucose"], "correct_index": None, "correct_indices": [0, 1], "answer": None},
    {"id": "c", "type": "SHORT_ANSWER", "difficulty": "medium", "question": "Wo findet der Calvin-Zyklus statt?",
     "choices": None, "correct_index": None, "correct_indices": None, "answer": "Im Stroma"},
]
REPLACEMENT = {"number": 3, "duplicate_of": 1, "stem": "Welches Enzym bindet CO2?", "answer": "RuBisCO"}


def answer(*replacements):
    return json.dumps({"tested": [], "replacements": replacements})


# Die Fragen stehen gemischt im Prompt. Für feste Nummern bleibt die Reihenfolge hier gleich.
@pytest.fixture
def fixed_order(monkeypatch):
    monkeypatch.setattr("app.services.generation.duplicate_service.random.sample", lambda items, count: list(items))


async def generate(responses, **request):
    runner = FakeStageRunner(responses)
    replacements = await generate_duplicate_replacements(
        db=None, request_id=uuid4(), req=GenerateRequest(topic="Photosynthese", count=3, **request),
        questions=QUESTIONS, stage_runner=runner,
    )
    return replacements, runner


async def test_only_the_duplicate_is_replaced(fixed_order):
    replacements, runner = await generate([answer(REPLACEMENT)])

    assert list(replacements) == ["c"]
    assert replacements["c"]["stem"] == "Welches Enzym bindet CO2?"
    assert replacements["c"]["answer"] == "RuBisCO"
    assert replacements["c"]["type"] == "SHORT_ANSWER"
    assert replacements["c"]["difficulty"] == "medium"
    assert [call.stage for call in runner.calls] == ["DEDUPLICATE"]


async def test_prompt_shows_every_question_with_its_correct_answer():
    _, runner = await generate([answer()])

    shown = [json.loads(line) for line in runner.calls[0].context["questions_raw"].splitlines()]
    assert [q["number"] for q in shown] == [1, 2, 3]
    assert {q["question"]: q["correct_answer"] for q in shown} == {
        "Wo läuft der Calvin-Zyklus ab?": "Stroma",
        "Welche Stoffe entstehen in der Lichtreaktion?": ["ATP", "NADPH"],
        "Wo findet der Calvin-Zyklus statt?": "Im Stroma",
    }


async def test_number_refers_to_the_shuffled_order(monkeypatch):
    monkeypatch.setattr(
        "app.services.generation.duplicate_service.random.sample", lambda items, count: [items[0], items[2], items[1]]
    )

    replacements, _ = await generate([answer({**REPLACEMENT, "number": 2})])

    assert list(replacements) == ["c"]


async def test_without_duplicates_nothing_is_replaced():
    replacements, _ = await generate([answer()])
    assert replacements == {}


@pytest.mark.parametrize("invalid", ["kein JSON", "[]", "{}", '{"replacements": null}'])
async def test_unusable_answer_is_requested_again_with_the_error(fixed_order, invalid):
    replacements, runner = await generate([invalid, answer(REPLACEMENT)])

    assert list(replacements) == ["c"]
    assert runner.calls[1].context["previous_error"]
    assert runner.calls[1].context["attempt"] == 1


@pytest.mark.parametrize("invalid", [
    "Frage 2",
    {"number": 4, "duplicate_of": 1, "stem": "Was ist ATP?", "answer": "x"},
    {"number": True, "duplicate_of": 0, "stem": "Was ist ATP?", "answer": "x"},
    {"number": 1, "duplicate_of": 3, "stem": "Was ist ATP?", "choices": ["x", "y"], "correct_index": 0},
    {"number": 2, "duplicate_of": None, "stem": "Was ist ATP?", "choices": ["x", "y"], "correct_indices": [0]},
    {"number": 2, "duplicate_of": 1, "choices": ["x", "y"], "correct_indices": [0]},
    {"number": 2, "duplicate_of": 1, "stem": "Was ist ATP?", "answer": "falscher Fragetyp"},
])
async def test_invalid_replacement_is_skipped_and_the_valid_one_kept(fixed_order, invalid):
    replacements, runner = await generate([answer(invalid, REPLACEMENT)])

    assert list(replacements) == ["c"]
    assert len(runner.calls) == 1


@pytest.mark.parametrize("responses", [
    ["kein JSON"] * 3,
    [LLMAPIError("Anfragelimit erreicht")],
    [PromptTemplateNotFound("DEDUPLICATE", "de")],
])
async def test_failed_check_keeps_all_questions(responses):
    replacements, _ = await generate(responses)
    assert replacements == {}


async def test_replacement_is_checked_against_the_materials(fixed_order):
    quote = "RuBisCO bindet CO2."
    fact_check = {"id": "1", "status": "supported", "evidence": [quote], "note": "Belegt."}

    replacements, runner = await generate(
        [answer(REPLACEMENT), json.dumps([fact_check])], context_text=quote,
    )

    assert [call.stage for call in runner.calls] == ["DEDUPLICATE", "FACT_CHECK"]
    assert runner.calls[0].context["context_text"] == quote
    assert replacements["c"]["fact_check"]["evidence"] == [quote]
