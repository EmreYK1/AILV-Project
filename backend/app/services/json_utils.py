import json
import re
from ..core.exceptions import ContentValidationError, LLMJSONError
from .slide_text import FORMULA_PATTERN


def safe_parse_json(raw: str):
    if not raw or not raw.strip():
        raise LLMJSONError(
            detail="LLM returned empty response",
            raw=raw,
        )

    text = raw.strip()

    # Entferne ```json ``` oder ``` ```
    text = re.sub(r"^```json", "", text, flags=re.IGNORECASE).strip()
    text = re.sub(r"^```", "", text).strip()
    text = re.sub(r"```$", "", text).strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        raise LLMJSONError(
            detail=f"{e.msg} (line {e.lineno})",
            raw=text,
        )


_JSON_ESCAPE = re.compile(r'\\(["\\/bfnrt]|u[0-9a-fA-F]{4})?')
# \n steht in einer Formel nur vor diesen Befehlen für den Backslash selbst, sonst ist es ein Zeilenumbruch.
_LATEX_AFTER_N = re.compile(r"(?:u|eq?|abla|ot|eg|otin)(?![a-zA-Z])")


def _escape_latex(formula: re.Match) -> str:
    text = formula[0]

    def fix(escape: re.Match) -> str:
        char = escape[1]
        is_command = char in ("b", "f", "r", "t") and text[escape.end():escape.end() + 1].isalpha()
        if is_command or char == "n" and _LATEX_AFTER_N.match(text, escape.end()):
            return "\\" + escape[0]
        return escape[0]

    return _JSON_ESCAPE.sub(fix, text)


def parse_json_with_formulas(raw: str):
    """Wie safe_parse_json, repariert aber LaTeX, dessen Backslashes die KI nicht verdoppelt hat."""
    text = FORMULA_PATTERN.sub(_escape_latex, raw or "")
    return safe_parse_json(_JSON_ESCAPE.sub(lambda m: m[0] if m[1] else "\\\\", text))


def parse_json_array(raw: str) -> list:
    data = parse_json_with_formulas(raw)
    if not isinstance(data, list):
        raise ContentValidationError("Response must be a JSON array")
    return data


def to_json_lines(items: list[dict]) -> str:
    return "\n".join(json.dumps(item, ensure_ascii=False) for item in items)
