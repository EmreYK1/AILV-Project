import json
import re
from ..core.exceptions import ContentValidationError, LLMJSONError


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


def parse_json_array(raw: str) -> list:
    data = safe_parse_json(raw)
    if not isinstance(data, list):
        raise ContentValidationError("Response must be a JSON array")
    return data


def to_json_lines(items: list[dict]) -> str:
    return "\n".join(json.dumps(item, ensure_ascii=False) for item in items)
