"""Antworten mischen: Lösung bleibt richtig, Position ist nicht vorhersehbar."""

import pytest

from app.services.generation.choice_shuffler import shuffle_choices

CHOICES = ["Alpha", "Beta", "Gamma", "Delta"]


def make_question(**overrides):
    return {
        "id": "question-1", "stem": "Was stimmt?", "type": "SCQ", "difficulty": "easy",
        "choices": list(CHOICES), "correct_index": 1, "rationale": "Beta erfüllt die Bedingung.",
        **overrides,
    }


def test_single_choice_solution_moves_to_every_position():
    results = [shuffle_choices(make_question()) for _ in range(300)]

    assert {q["correct_index"] for q in results} == {0, 1, 2, 3}
    assert all(q["choices"][q["correct_index"]] == "Beta" for q in results)
    assert all(sorted(q["choices"]) == sorted(CHOICES) for q in results)


def test_multiple_response_keeps_all_solutions_sorted():
    question = make_question(type="MCQ", correct_index=None, correct_indices=[0, 2])

    results = [shuffle_choices(question) for _ in range(300)]

    assert len({tuple(q["correct_indices"]) for q in results}) == 6
    for result in results:
        assert {result["choices"][i] for i in result["correct_indices"]} == {"Alpha", "Gamma"}
        assert result["correct_indices"] == sorted(result["correct_indices"])


@pytest.mark.parametrize("overrides", [
    {"type": "TRUE_FALSE", "choices": ["TRUE", "FALSE"]},
    {"type": "SHORT_ANSWER", "choices": None, "correct_index": None, "answer": "Beta"},
])
def test_other_types_stay_unchanged(overrides):
    question = make_question(**overrides)
    assert all(shuffle_choices(question) == question for _ in range(20))


# Nach dem Mischen würden diese Texte auf die falsche Antwort zeigen.
@pytest.mark.parametrize("rationale", [
    "Antwort B ist richtig, weil sie die Bedingung erfüllt.",
    "Die Aussagen 0, 1, 3 und 4 sind korrekt.",
    "Beide Kriterien passen (Optionen 0 und 2 korrekt).",
    "A und C sind korrekt.",
    "Option (B) is correct.",
    "Only the second option is correct.",
    "Die erste Aussage ist falsch.",
])
def test_question_with_position_in_rationale_is_not_shuffled(rationale):
    question = make_question(rationale=rationale)
    assert all(shuffle_choices(question) == question for _ in range(20))


@pytest.mark.parametrize("last_choice", [
    "Alle genannten Antworten", "Keine der oben genannten", "All of the above", "None of the above", "A und B",
])
def test_question_with_choice_about_other_choices_is_not_shuffled(last_choice):
    question = make_question(choices=["Alpha", "Beta", "Gamma", last_choice])
    assert all(shuffle_choices(question) == question for _ in range(20))
