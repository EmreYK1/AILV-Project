from ...core.exceptions import ContentValidationError
from .content_validator import validate_question


def validate_replacement(item: object, originals: list[dict]) -> None:
    if not isinstance(item, dict):
        raise ContentValidationError("Replacement is not an object")

    number = item.get("number")
    if type(number) is not int or not 1 <= number <= len(originals):
        raise ContentValidationError(f"Replacement has invalid number '{number}'")
    label = f"Replacement for question {number}"
    if not isinstance(item.get("knowledge"), str) or not item["knowledge"].strip():
        raise ContentValidationError(f"{label} field 'knowledge' must be a non-empty string")
    if "stem" not in item:
        raise ContentValidationError(f"{label} missing field 'stem'")

    original = originals[number - 1]
    validate_question({**item, "type": original["type"], "difficulty": original["difficulty"]}, label)
