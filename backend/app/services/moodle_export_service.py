from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from html import escape

from .slide_text import split_formulas

# Mapping von unseren internen Typen auf das, was Moodle im XML erwartet
# SCQ  → multichoice (single=true):  genau 1 richtige Antwort
# MCQ  → multichoice (single=false): mehrere richtige Antworten (Multiple Response)
_TYPE_MAP: dict[str, str] = {
    "SCQ": "multichoice",
    "MCQ": "multichoice",
    "TRUE_FALSE": "truefalse",
    "SHORT_ANSWER": "shortanswer",
}

# Zeichen, die in XML 1.0 auch maskiert nicht erlaubt sind
_INVALID_XML_CHARS = re.compile(r"[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\U00010000-\U0010FFFF]")


def build_moodle_xml(questions: list[dict], topic: str) -> str:
    quiz = ET.Element("quiz")

    for q in questions:
        q_type_raw: str = (q.get("type") or "").upper()
        moodle_type = _TYPE_MAP.get(q_type_raw)

        # Unbekannte Typen überspringen – lieber nichts exportieren als kaputtes XML
        if moodle_type is None:
            continue

        question_el = _build_question_element(q, moodle_type, q_type_raw)
        if question_el is not None:
            quiz.append(question_el)

    return _serialize(quiz)


def _to_html(text: str) -> str:
    # Moodle setzt Formeln zwischen \( und \).
    marked = "".join(rf"\({part}\)" if is_formula else part for part, is_formula in split_formulas(text))
    return f"<p>{escape(marked, quote=False)}</p>"


def _append_feedback(answer_el: ET.Element, rationale: str) -> None:
    feedback_el = ET.SubElement(answer_el, "feedback", format="html")
    ET.SubElement(feedback_el, "text").text = _to_html(rationale) if rationale else ""


def _build_question_element(q: dict, moodle_type: str, q_type_raw: str) -> ET.Element | None:
    correct_is_true = _resolve_correct_is_true(q) if moodle_type == "truefalse" else None
    if moodle_type == "truefalse" and correct_is_true is None:
        if q.get("correct_index") not in range(len(q.get("choices") or [])):
            return None
        # Unbekannte Antworttexte: Als Single Choice bleibt die Lösung eindeutig.
        moodle_type = "multichoice"

    question_el = ET.Element("question", type=moodle_type)

    stem: str = q.get("stem") or q.get("question") or ""
    name_el = ET.SubElement(question_el, "name")
    ET.SubElement(name_el, "text").text = stem[:80] if stem else "Frage"

    questiontext_el = ET.SubElement(question_el, "questiontext", format="html")
    ET.SubElement(questiontext_el, "text").text = _to_html(stem)

    # Moodle meckert beim Import, wenn generalfeedback fehlt
    generalfeedback_el = ET.SubElement(question_el, "generalfeedback", format="html")
    ET.SubElement(generalfeedback_el, "text").text = ""

    ET.SubElement(question_el, "defaultgrade").text = "1.0000000"
    ET.SubElement(question_el, "penalty").text = "0.3333333"
    ET.SubElement(question_el, "hidden").text = "0"

    if moodle_type == "multichoice":
        if q_type_raw == "MCQ":
            if not _append_mcq_multiple_answers(question_el, q):
                return None
        else:
            _append_scq_answers(question_el, q)
    elif moodle_type == "truefalse":
        _append_truefalse_answers(question_el, q, correct_is_true)
    elif moodle_type == "shortanswer":
        _append_shortanswer_answers(question_el, q)

    return question_el


def _append_scq_answers(question_el: ET.Element, q: dict) -> None:
    """SCQ: Single Choice – genau 1 richtige Antwort (single=true)."""
    ET.SubElement(question_el, "single").text = "true"
    ET.SubElement(question_el, "shuffleanswers").text = "1"
    ET.SubElement(question_el, "answernumbering").text = "abc"

    choices: list[str] = q.get("choices") or []
    correct_index: int | None = q.get("correct_index")
    rationale: str = q.get("rationale") or ""

    for i, choice_text in enumerate(choices):
        is_correct = correct_index is not None and i == correct_index
        fraction = "100" if is_correct else "0"

        answer_el = ET.SubElement(question_el, "answer", fraction=fraction, format="html")
        ET.SubElement(answer_el, "text").text = _to_html(choice_text)

        # Die Begründung hängen wir nur an die richtige Antwort
        _append_feedback(answer_el, rationale if is_correct else "")


def _append_mcq_multiple_answers(question_el: ET.Element, q: dict) -> bool:
    """MCQ: Multiple Response – mehrere richtige Antworten (single=false).

    Moodle verteilt 100% gleichmäßig auf alle korrekten Antworten.
    Falsche Antworten erhalten einen negativen Abzug (Standard: -100/n).
    Gibt False zurück, wenn die Frage übersprungen werden soll (keine gültigen correct_indices).
    """
    choices: list[str] = q.get("choices") or []
    correct_indices: list[int] = q.get("correct_indices") or []
    rationale: str = q.get("rationale") or ""

    # MCQ ohne korrekte Antworten ist ungültig – Frage überspringen
    if not correct_indices:
        return False

    ET.SubElement(question_el, "single").text = "false"
    ET.SubElement(question_el, "shuffleanswers").text = "1"
    ET.SubElement(question_el, "answernumbering").text = "abc"

    # Punkte gleichmäßig auf alle richtigen Antworten verteilen
    n_correct = len(correct_indices)
    fraction_per_correct = round(100 / n_correct, 7)
    # Negativabzug für Falschantworten (Standard in Moodle-MCQ)
    n_wrong = len(choices) - n_correct
    fraction_per_wrong = round(-100 / n_wrong, 7) if n_wrong > 0 else 0

    for i, choice_text in enumerate(choices):
        is_correct = i in correct_indices
        fraction = f"{fraction_per_correct:.7f}" if is_correct else f"{fraction_per_wrong:.7f}"

        answer_el = ET.SubElement(question_el, "answer", fraction=fraction, format="html")
        ET.SubElement(answer_el, "text").text = _to_html(choice_text)

        _append_feedback(answer_el, rationale if is_correct else "")

    return True


# Alles, was irgendwie „wahr" oder „falsch" bedeutet
_TRUE_TOKENS = frozenset({"true", "wahr", "richtig", "korrekt", "correct", "yes", "ja", "1"})
_FALSE_TOKENS = frozenset({"false", "falsch", "unwahr", "inkorrekt", "incorrect", "no", "nein", "0"})


def _parse_boolish(text: str) -> bool | None:
    normalized = text.strip().lower()
    if normalized in _TRUE_TOKENS:
        return True
    if normalized in _FALSE_TOKENS:
        return False
    return None


# Ist die richtige Antwort 'true'? Erst choices prüfen, dann answer als Fallback; None = nicht eindeutig
def _resolve_correct_is_true(q: dict) -> bool | None:
    choices: list[str] = q.get("choices") or []
    correct_index: int | None = q.get("correct_index")

    if choices and correct_index is not None:
        if len(choices) != 2 or correct_index not in (0, 1):
            return None
        correct = _parse_boolish(choices[correct_index])
        other = _parse_boolish(choices[1 - correct_index])
        if correct == other:
            return None
        return correct if correct is not None else not other

    # Fallback: answer-Feld auswerten
    raw_answer = q.get("answer")
    if raw_answer is not None:
        if isinstance(raw_answer, bool):
            return raw_answer
        parsed = _parse_boolish(str(raw_answer))
        if parsed is not None:
            return parsed

    return None


def _append_truefalse_answers(question_el: ET.Element, q: dict, correct_is_true: bool) -> None:
    # Moodle erwartet genau diese Reihenfolge: erst true, dann false
    for label, is_correct_answer in (("true", correct_is_true), ("false", not correct_is_true)):
        fraction = "100" if is_correct_answer else "0"
        answer_el = ET.SubElement(question_el, "answer", fraction=fraction, format="moodle_auto_format")
        ET.SubElement(answer_el, "text").text = label
        _append_feedback(answer_el, (q.get("rationale") or "") if is_correct_answer else "")


def _append_shortanswer_answers(question_el: ET.Element, q: dict) -> None:
    ET.SubElement(question_el, "usecase").text = "0"  # Groß-/Kleinschreibung ignorieren

    answer_text: str = str(q.get("answer") or "")
    answer_el = ET.SubElement(question_el, "answer", fraction="100", format="moodle_auto_format")
    ET.SubElement(answer_el, "text").text = answer_text
    _append_feedback(answer_el, q.get("rationale") or "")


def _serialize(quiz: ET.Element) -> str:
    ET.indent(quiz, space="  ")

    xml_str: str = ET.tostring(quiz, encoding="unicode", xml_declaration=False)

    # ET.tostring gibt keine XML-Deklaration aus, Moodle braucht sie aber
    declaration = '<?xml version="1.0" encoding="UTF-8"?>\n'
    return declaration + _INVALID_XML_CHARS.sub("", xml_str)
