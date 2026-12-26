from ...core.exceptions import ContentValidationError
from .content_validator import validate_question


def validate_replacement(item: object, questions: list[dict]) -> None:
    if not isinstance(item, dict):
        raise ContentValidationError("Replacement is not an object")

    number, duplicate_of = item.get("number"), item.get("duplicate_of")
    if type(number) is not int or not 1 <= number <= len(questions):
        raise ContentValidationError(f"Replacement has invalid number '{number}'")
    label = f"Replacement for question {number}"
    # So bleibt von mehreren gleichen Fragen immer die erste erhalten.
    if type(duplicate_of) is not int or not 1 <= duplicate_of < number:
        raise ContentValidationError(f"{label} has invalid duplicate_of '{duplicate_of}'")
    if "stem" not in item:
        raise ContentValidationError(f"{label} missing field 'stem'")

    original = questions[number - 1]
    validate_question({**item, "type": original["type"], "difficulty": original["difficulty"]}, label)
