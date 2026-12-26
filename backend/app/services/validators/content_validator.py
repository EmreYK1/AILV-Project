from ...core.exceptions import ContentValidationError

ALLOWED_TYPES = ("SCQ", "MCQ", "SHORT_ANSWER", "TRUE_FALSE")
ALLOWED_DIFFICULTIES = ("easy", "medium", "hard")


def _is_filled_text(value: object) -> bool:
    return isinstance(value, str) and bool(value.strip())


def validate_question(item: dict, label: str) -> None:
    # Typ prüfen
    if item["type"] not in ALLOWED_TYPES:
        raise ContentValidationError(
            f"{label} has invalid type '{item['type']}'"
        )

    # Schwierigkeit prüfen
    if item["difficulty"] not in ALLOWED_DIFFICULTIES:
        raise ContentValidationError(
            f"{label} has invalid difficulty '{item['difficulty']}'"
        )

    if not _is_filled_text(item["stem"]):
        raise ContentValidationError(f"{label} field 'stem' must be a non-empty string")

    for key in ("answer", "rationale"):
        if item.get(key) is not None and not isinstance(item[key], str):
            raise ContentValidationError(f"{label} field '{key}' must be string")

    qtype = item["type"]

    # SCQ und TRUE_FALSE: choices + genau 1 correct_index
    if qtype in {"SCQ", "TRUE_FALSE"}:
        if "choices" not in item or not isinstance(item["choices"], list):
            raise ContentValidationError(
                f"{label} ({qtype}) must have 'choices' array"
            )
        if len(item["choices"]) < 2:
            raise ContentValidationError(
                f"{label} ({qtype}) must have at least 2 choices"
            )
        if qtype == "TRUE_FALSE" and len(item["choices"]) != 2:
            raise ContentValidationError(
                f"{label} (TRUE_FALSE) must have exactly 2 choices"
            )
        if type(item.get("correct_index")) is not int:
            raise ContentValidationError(
                f"{label} ({qtype}) must have integer 'correct_index'"
            )
        if not (0 <= item["correct_index"] < len(item["choices"])):
            raise ContentValidationError(
                f"{label} ({qtype}) has invalid correct_index"
            )

    # MCQ (Multiple Response): choices + correct_indices (Liste mit mind. 1 Eintrag)
    elif qtype == "MCQ":
        if item.get("correct_index") is not None:
            raise ContentValidationError(
                f"{label} (MCQ) must not have 'correct_index' – use 'correct_indices' instead"
            )
        if "choices" not in item or not isinstance(item["choices"], list):
            raise ContentValidationError(
                f"{label} (MCQ) must have 'choices' array"
            )
        if len(item["choices"]) < 2:
            raise ContentValidationError(
                f"{label} (MCQ) must have at least 2 choices"
            )
        if "correct_indices" not in item or not isinstance(item["correct_indices"], list):
            raise ContentValidationError(
                f"{label} (MCQ) must have 'correct_indices' array"
            )
        if len(item["correct_indices"]) < 1:
            raise ContentValidationError(
                f"{label} (MCQ) must have at least 1 correct index in 'correct_indices'"
            )
        seen_indices: set[int] = set()
        for idx in item["correct_indices"]:
            if type(idx) is not int or not (0 <= idx < len(item["choices"])):
                raise ContentValidationError(
                    f"{label} (MCQ) has invalid entry in 'correct_indices': {idx}"
                )
            if idx in seen_indices:
                raise ContentValidationError(
                    f"{label} (MCQ) has duplicate index {idx} in 'correct_indices'"
                )
            seen_indices.add(idx)

    # SHORT_ANSWER: kein correct_index/correct_indices erlaubt
    elif qtype == "SHORT_ANSWER":
        if item.get("correct_index") is not None:
            raise ContentValidationError(
                f"{label} (SHORT_ANSWER) must not have 'correct_index'"
            )
        if item.get("correct_indices") is not None:
            raise ContentValidationError(
                f"{label} (SHORT_ANSWER) must not have 'correct_indices'"
            )
        if not _is_filled_text(item.get("answer")):
            raise ContentValidationError(
                f"{label} (SHORT_ANSWER) must have a non-empty 'answer'"
            )

    if qtype != "SHORT_ANSWER" and not all(map(_is_filled_text, item["choices"])):
        raise ContentValidationError(f"{label} ({qtype}) has an empty or non-text choice")


def validate_content(data, expected_count: int):
    if not isinstance(data, list):
        raise ContentValidationError("Content must be a JSON array")

    if len(data) != expected_count:
        raise ContentValidationError(
            f"Expected {expected_count} items, got {len(data)}"
        )

    for i, item in enumerate(data):
        if not isinstance(item, dict):
            raise ContentValidationError(f"Item {i} is not an object")

        # Pflichtfelder
        for key in ("id", "stem", "type", "difficulty"):
            if key not in item:
                raise ContentValidationError(
                    f"Item {i} missing field '{key}'"
                )

        validate_question(item, label=f"Item {i}")
