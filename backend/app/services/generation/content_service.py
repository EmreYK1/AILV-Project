from ..llm_provider import LLMProvider
from sqlalchemy.orm import Session
from uuid import UUID
import json
from ..json_utils import parse_json_with_formulas
from ...core.exceptions import LLMJSONError, ContentValidationError
from ..validators.content_validator import validate_content
from .stage_runner import StageRunner, run_stage
from typing import Optional

async def generate_valid_content(
    db: Session,
    request_id: UUID,
    language: str,
    topic: str,
    skeleton: list[dict],
    max_attempts: int = 3,
    context_text: Optional[str] = None,
    upload_context: Optional[str] = None,
    custom_prompt: Optional[str] = None,
    stage_runner: Optional[StageRunner] = None,
    llm_provider: Optional[LLMProvider] = None,
) -> list[dict]:
    runner = run_stage if stage_runner is None else stage_runner
    context = {
        "skeleton_data": json.dumps(skeleton, ensure_ascii=False, indent=2),
        "topic": topic,
        "language": language,
        "context_text": context_text,
        "upload_context": upload_context,
    }

    last_error: Exception | None = None

    for attempt in range(1, max_attempts + 1):
        llm_response = await runner(
            db=db,
            request_id=request_id,
            stage="CONTENT",
            language=language,
            context=context,
            custom_prompt=custom_prompt,
            llm_provider=llm_provider,
        )

        try:
            content = parse_json_with_formulas(llm_response)
            # id aus dem Skeleton übernehmen, falls das LLM es weggelassen hat
            if isinstance(content, list):
                for item, skeleton_item in zip(content, skeleton):
                    if isinstance(item, dict):
                        item.setdefault("id", skeleton_item["id"])
            validate_content(content, expected_count=len(skeleton))
            return content

        except (LLMJSONError, ContentValidationError) as e:
            last_error = e
            context["previous_error"] = str(e)
            context["attempt"] = attempt

    raise last_error
