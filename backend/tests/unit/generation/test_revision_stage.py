"""REVISE schreibt neue Fassungen markierter Fragen, auf Wunsch nach einer Anmerkung."""

import json
from uuid import uuid4

import pytest

from app.core.exceptions import ContentValidationError, LLMAPIError
from app.models.generate_models import GenerateRequest
from app.services.generation.revision_service import revise_questions
from fakes.fake_stage_runner import FakeStageRunner

SHORT = {
    "id": uuid4(), "type": "SHORT_ANSWER", "difficulty": "easy", "stem": "Wo läuft der Calvin-Zyklus ab?",
    "choices": None, "correct_index": None, "correct_indices": None, "answer": "Im Stroma", "rationale": None,
}
SCQ = {
    "id": uuid4(), "type": "SCQ", "difficulty": "hard", "stem": "Was liefert die Lichtreaktion?",
    "choices": ["ATP", "Glucose"], "correct_index": 0, "correct_indices": None, "answer": None, "rationale": "ATP.",
}
NEW_SHORT = {"number": 1, "stem": "Welches Enzym bindet CO2?", "answer": "RuBisCO"}
NEW_SCQ = {
    "number": 2, "stem": "Woher stammt der Sauerstoff?", "choices": ["Wasser", "CO2"], "correct_index": 0,
    "rationale": "Aus der Spaltung von Wasser.",
}


async def revise(responses, questions=(SHORT, SCQ), instruction=None, other_stems=(), **request):
    runner = FakeStageRunner([r if isinstance(r, Exception) else json.dumps(r) for r in responses])
    revisions, prompt_id = await revise_questions(
        db=None, request_id=uuid4(), req=GenerateRequest(topic="Photosynthese", count=2, **request),
        questions=list(questions), other_stems=list(other_stems), instruction=instruction, stage_runner=runner,
    )
    return revisions, runner, prompt_id


async def test_every_question_gets_its_new_version():
    revisions, runner, prompt_id = await revise([[NEW_SCQ, NEW_SHORT]])

    assert revisions[SHORT["id"]]["answer"] == "RuBisCO"
    assert revisions[SCQ["id"]]["stem"] == "Woher stammt der Sauerstoff?"
    assert revisions[SCQ["id"]]["choices"][revisions[SCQ["id"]]["correct_index"]] == "Wasser"
    assert (revisions[SCQ["id"]]["type"], revisions[SCQ["id"]]["difficulty"]) == ("SCQ", "hard")
    assert [call.stage for call in runner.calls] == ["REVISE"]
    assert prompt_id is not None


async def test_prompt_shows_question_note_and_other_questions():
    _, runner, _ = await revise(
        [[NEW_SHORT]], questions=[SHORT], instruction="Zu leicht", other_stems=["Was ist ATP?"],
    )

    context = runner.calls[0].context
    assert json.loads(context["questions_raw"]) == {
        "number": 1, "type": "SHORT_ANSWER", "difficulty": "easy",
        "stem": "Wo läuft der Calvin-Zyklus ab?", "answer": "Im Stroma",
    }
    assert context["instruction"] == "Zu leicht"
    assert context["other_questions"] == "- Was ist ATP?"


AS_TRUE_FALSE = {
    "number": 1, "type": "TRUE_FALSE", "difficulty": "hard", "stem": "Der Calvin-Zyklus läuft im Stroma ab.",
    "choices": ["TRUE", "FALSE"], "correct_index": 0,
}


async def test_note_can_change_type_and_difficulty():
    revisions, _, _ = await revise([[AS_TRUE_FALSE]], questions=[SHORT], instruction="Lieber Wahr/Falsch, schwerer")

    revision = revisions[SHORT["id"]]
    assert (revision["type"], revision["difficulty"], revision["answer"]) == ("TRUE_FALSE", "hard", None)


async def test_type_and_difficulty_stay_without_note():
    revisions, runner, _ = await revise(
        [[AS_TRUE_FALSE], [{**NEW_SHORT, "difficulty": "hard"}]], questions=[SHORT],
    )

    assert (revisions[SHORT["id"]]["type"], revisions[SHORT["id"]]["difficulty"]) == ("SHORT_ANSWER", "easy")
    assert len(runner.calls) == 2


@pytest.mark.parametrize("rest", [[], [{**NEW_SCQ, "correct_index": 7}], [{**NEW_SCQ, "number": 9}], ["Text"]])
async def test_only_missing_questions_are_requested_again(rest):
    revisions, runner, _ = await revise([[NEW_SHORT, *rest], [NEW_SCQ]])

    assert set(revisions) == {SHORT["id"], SCQ["id"]}
    second = runner.calls[1].context
    assert json.loads(second["questions_raw"])["number"] == 2
    assert second["previous_error"]


async def test_usable_versions_survive_when_the_rest_never_arrives():
    revisions, runner, _ = await revise([[NEW_SHORT], [], LLMAPIError("Zeitüberschreitung")])

    assert list(revisions) == [SHORT["id"]]
    assert len(runner.calls) == 3


async def test_provider_error_is_retried_without_feedback_to_the_model():
    revisions, runner, _ = await revise([LLMAPIError("Überlastet"), [NEW_SHORT, NEW_SCQ]])

    assert len(revisions) == 2
    assert "previous_error" not in runner.calls[1].context


@pytest.mark.parametrize(("response", "error"), [
    ([], ContentValidationError), ({"number": 1}, ContentValidationError), (LLMAPIError("Limit"), LLMAPIError),
])
async def test_fails_when_no_attempt_is_usable(response, error):
    with pytest.raises(error):
        await revise([response] * 3)


async def test_new_versions_are_checked_against_the_materials():
    checked = [{"id": "1", "status": "supported", "evidence": ["Das Enzym RuBisCO bindet CO2."], "note": "Belegt."}]

    revisions, runner, _ = await revise(
        [[NEW_SHORT], checked], questions=[SHORT], context_text="Das Enzym RuBisCO bindet CO2.",
    )

    assert [call.stage for call in runner.calls] == ["REVISE", "FACT_CHECK"]
    assert revisions[SHORT["id"]]["fact_check"]["status"] == "supported"
