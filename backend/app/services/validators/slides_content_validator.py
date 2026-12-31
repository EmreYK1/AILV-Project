import math
from typing import NamedTuple

from ...core.exceptions import SlidesContentValidationError
from ...models.slides_models import (
    DEFAULT_CONTENT_MODE,
    FREETEXT_MAX_WORDS,
    FREETEXT_MIN_WORDS,
)
from ..slide_text import count_words

PLACEHOLDER_STRINGS = {"...", "placeholder", "tbd", "todo", "lorem ipsum"}

MIN_BULLET_WORDS = 3
MAX_BULLET_WORDS = 18
MAX_TEXT_WORDS = 60
MIN_NOTES_WORDS = 20
MAX_NOTES_WORDS = 250
MAX_CODE_LINES = 15
MAX_CODE_LINE_LENGTH = 80
EXAMPLE_RATIO = 0.30
LAYOUTS_WITHOUT_EXAMPLES = ("objectives", "question")


class LayoutRule(NamedTuple):
    min_bullets: int
    max_bullets: int
    has_text: bool = False


BULLET_RULES = {
    "title":   LayoutRule(1, 2),
    "content": LayoutRule(3, 7),
    "closing": LayoutRule(2, 5),
}

LAYOUT_RULES = {
    "objectives": LayoutRule(2, 5),
    "bullets":    LayoutRule(3, 6),
    "definition": LayoutRule(2, 4, has_text=True),
    "comparison": LayoutRule(0, 2),
    "process":    LayoutRule(3, 6),
    "example":    LayoutRule(0, 5, has_text=True),
    "question":   LayoutRule(0, 5, has_text=True),
    "code":       LayoutRule(1, 4, has_text=True),
}


def validate_freetext_body(
    body_text: object,
    position: object,
    error_cls: type[Exception] = SlidesContentValidationError,
) -> int:
    """Prüft body_text einer Inhaltsfolie und gibt die Wortanzahl zurück."""
    if not isinstance(body_text, str) or not body_text.strip():
        raise error_cls(
            f"Content slide at position {position} needs a non-empty 'body_text' "
            f"(continuous text of {FREETEXT_MIN_WORDS}-{FREETEXT_MAX_WORDS} words) in freetext mode."
        )
    if body_text.strip().lower() in PLACEHOLDER_STRINGS:
        raise error_cls(
            f"Slide at position {position}: 'body_text' looks like a placeholder: '{body_text}'."
        )
    words = count_words(body_text)
    if words < FREETEXT_MIN_WORDS:
        raise error_cls(
            f"Slide at position {position}: 'body_text' has only {words} word(s) "
            f"(min. {FREETEXT_MIN_WORDS}). Write continuous text of "
            f"{FREETEXT_MIN_WORDS}-{FREETEXT_MAX_WORDS} words."
        )
    if words > FREETEXT_MAX_WORDS:
        raise error_cls(
            f"Slide at position {position}: 'body_text' has {words} words "
            f"(max. {FREETEXT_MAX_WORDS}). Shorten it to {FREETEXT_MIN_WORDS}-{FREETEXT_MAX_WORDS} words."
        )
    return words


def _validate_text_list(
    values: object, name: str, position: int, error_cls: type[Exception],
) -> None:
    if not isinstance(values, list):
        raise error_cls(f"Slide at position {position} has invalid '{name}' (must be array).")
    for i, value in enumerate(values):
        if not isinstance(value, str) or not value.strip():
            raise error_cls(f"Slide at position {position}: entry {i} in '{name}' is empty or invalid.")
        if value.strip().lower() in PLACEHOLDER_STRINGS:
            raise error_cls(
                f"Slide at position {position}: entry {i} in '{name}' looks like a placeholder: '{value}'."
            )


def _validate_columns(columns: object, position: int, error_cls: type[Exception]) -> None:
    if not isinstance(columns, list) or not 2 <= len(columns) <= 3:
        raise error_cls(f"Comparison slide at position {position} needs 2 or 3 entries in 'columns'.")
    for column in columns:
        if not isinstance(column, dict):
            raise error_cls(f"Slide at position {position}: every entry in 'columns' must be an object.")
        _validate_text_list([column.get("heading")], "heading", position, error_cls)
        points = column.get("points")
        _validate_text_list(points, "points", position, error_cls)
        if not 2 <= len(points) <= 5:
            raise error_cls(
                f"Slide at position {position}: column '{column['heading']}' needs 2 to 5 points, got {len(points)}."
            )


def _validate_code(code: str, position: int, error_cls: type[Exception]) -> None:
    lines = code.strip("\n").split("\n")
    if "```" in code or len(lines) > MAX_CODE_LINES or max(map(len, lines)) > MAX_CODE_LINE_LENGTH:
        raise error_cls(
            f"Slide at position {position}: 'body_text' must be plain source code without ``` and with at most "
            f"{MAX_CODE_LINES} lines of {MAX_CODE_LINE_LENGTH} characters."
        )


def _validate_notes(notes: object, position: int, required: bool, error_cls: type[Exception]) -> None:
    if notes is None and not required:
        return
    words = count_words(notes) if isinstance(notes, str) else 0
    if not MIN_NOTES_WORDS <= words <= MAX_NOTES_WORDS:
        raise error_cls(
            f"Slide at position {position}: 'notes' must contain speaker notes of "
            f"{MIN_NOTES_WORDS}-{MAX_NOTES_WORDS} words, got {words}."
        )


def validate_slide_fields(
    item: dict, layout: str | None, freetext: bool, error_cls: type[Exception],
) -> None:
    """Regeln für den Inhalt einer Folie, gleich für SLIDES_CONTENT und SLIDES_IMPROVE."""
    position = item["position"]
    slide_type = item["slide_type"]
    bullets = item.get("bullets", [])
    is_freetext = freetext and slide_type == "content"

    _validate_text_list(bullets, "bullets", position, error_cls)
    if is_freetext:
        if bullets:
            raise error_cls(
                f"Content slide at position {position} must have an empty 'bullets' "
                f"array in freetext mode; put the text into 'body_text'."
            )
        validate_freetext_body(item.get("body_text"), position, error_cls)
    else:
        rule = LAYOUT_RULES[layout] if layout else BULLET_RULES[slide_type]
        if not rule.min_bullets <= len(bullets) <= rule.max_bullets:
            raise error_cls(
                f"Slide at position {position} ('{layout or slide_type}') must have "
                f"{rule.min_bullets}–{rule.max_bullets} bullets, got {len(bullets)}."
            )
        if rule.has_text:
            _validate_text_list([item.get("body_text")], "body_text", position, error_cls)
            words = count_words(item["body_text"])
            if layout == "code":
                _validate_code(item["body_text"], position, error_cls)
            elif words > MAX_TEXT_WORDS:
                raise error_cls(
                    f"Slide at position {position}: 'body_text' has {words} words "
                    f"(max. {MAX_TEXT_WORDS}). Move details into 'notes'."
                )

    if layout == "comparison":
        _validate_columns(item.get("columns"), position, error_cls)

    if slide_type == "content":
        # Antwortmöglichkeiten einer Verständnisfrage dürfen einzelne Wörter sein.
        min_words = 1 if layout == "question" else MIN_BULLET_WORDS
        for bullet in bullets:
            words = count_words(bullet)
            if not min_words <= words <= MAX_BULLET_WORDS:
                raise error_cls(
                    f"Slide at position {position}: bullet has {words} word(s), allowed are "
                    f"{min_words}-{MAX_BULLET_WORDS}. State one point briefly and move details "
                    f"into 'notes'. Got: '{bullet}'."
                )

    examples = item.get("examples", [])
    _validate_text_list(examples, "examples", position, error_cls)
    if slide_type != "content" and examples:
        raise error_cls(
            f"Slide at position {position} ('{slide_type}') must not contain examples. "
            f"Set 'examples' to an empty array []."
        )

    _validate_notes(item.get("notes"), position, layout is not None, error_cls)


def validate_slides_content(
    data: list,
    outline: list,
    content_mode: str = DEFAULT_CONTENT_MODE,
) -> None:
    freetext = content_mode == "freetext"
    if not isinstance(data, list):
        raise SlidesContentValidationError("Content must be a JSON array.")

    if len(data) != len(outline):
        raise SlidesContentValidationError(
            f"Expected {len(outline)} slides, got {len(data)}."
        )

    content_slide_count = 0
    content_slides_with_example = 0

    for i, (item, outline_item) in enumerate(zip(data, outline)):
        if not isinstance(item, dict):
            raise SlidesContentValidationError(f"Item {i} is not an object.")

        for key in ("position", "slide_type", "title"):
            if key not in item:
                raise SlidesContentValidationError(
                    f"Item {i} missing field '{key}'."
                )

        position = item["position"]
        expected_position = outline_item["position"]
        if type(position) is not int or position != expected_position:
            raise SlidesContentValidationError(
                f"Item {i} has position {position}, expected {expected_position} from outline."
            )

        if not isinstance(item["title"], str) or item["title"].strip() != outline_item["title"].strip():
            raise SlidesContentValidationError(
                f"Item at position {position} has title '{item['title']}', "
                f"expected '{outline_item['title']}' from outline."
            )

        if item["slide_type"] != outline_item["slide_type"]:
            raise SlidesContentValidationError(
                f"Item at position {position} has slide_type '{item['slide_type']}', "
                f"expected '{outline_item['slide_type']}' from outline."
            )

        layout = outline_item.get("layout")
        validate_slide_fields(item, layout, freetext, SlidesContentValidationError)

        if item["slide_type"] == "content" and layout not in LAYOUTS_WITHOUT_EXAMPLES:
            content_slide_count += 1
            if item.get("examples") or layout in ("example", "code"):
                content_slides_with_example += 1

    if content_slide_count > 0:
        required = math.ceil(content_slide_count * EXAMPLE_RATIO)
        if content_slides_with_example < required:
            raise SlidesContentValidationError(
                f"At least {required} of {content_slide_count} content slide(s) "
                f"({int(EXAMPLE_RATIO * 100)} %, rounded up) must have at least one entry "
                f"in 'examples'. Only {content_slides_with_example} slide(s) do."
            )
