import random
import re

# Verweise auf die Position einer Antwort, z. B. "Antwort B", "Aussagen 0 und 3", "A und C", "die erste Option".
_POSITION_REFERENCE = re.compile(
    r"(?i:\b(?:antwort|aussage|option|answer|statement|choice)\w*)\s+\(?(?:[A-F]|\d)\b"
    r"|\b[A-F]\s*(?:,|und|oder|and|or)\s*[A-F]\b"
    r"|\b[A-F]\s+(?:ist|sind|is|are)\b"
    r"|\([A-F]\)"
    r"|(?i:\b(?:erste|zweite|dritte|vierte|fünfte|letzte|first|second|third|fourth|fifth|last)\w*"
    r"\s+(?:antwort|aussage|option|answer|statement|choice))"
)
_ALL_OR_NONE = re.compile(r"(?i)\b(?:alle|keine|all|none)\b.*\b(?:genannten|oben|above)\b")


def _refers_to_other_choices(question: dict) -> bool:
    choices = question["choices"]
    return any(_POSITION_REFERENCE.search(text) for text in [question.get("rationale") or "", *choices]) or any(
        _ALL_OR_NONE.search(choice) for choice in choices
    )


# Die KI setzt die richtige Antwort bevorzugt an dieselbe Stelle.
def shuffle_choices(question: dict) -> dict:
    if question["type"] not in ("SCQ", "MCQ") or _refers_to_other_choices(question):
        return question

    order = random.sample(range(len(question["choices"])), len(question["choices"]))
    shuffled = {**question, "choices": [question["choices"][old] for old in order]}
    if question["type"] == "SCQ":
        shuffled["correct_index"] = order.index(question["correct_index"])
    else:
        shuffled["correct_indices"] = sorted(order.index(old) for old in question["correct_indices"])
    return shuffled
