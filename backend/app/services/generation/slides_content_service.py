import json
from typing import Optional
from uuid import UUID
from sqlalchemy.orm import Session

from ..json_utils import parse_json_with_formulas
from ...core.exceptions import LLMJSONError, SlidesContentValidationError
from ..validators.slides_content_validator import LAYOUT_RULES, validate_slides_content
from .stage_runner import StageRunner, run_stage
from ..llm_provider import LLMProvider
from ...models.slides_models import DEFAULT_CONTENT_MODE


def apply_layouts(slides: list[dict], source: list[dict]) -> None:
    """Das Layout steht seit der Gliederung fest; Felder, die es nicht anzeigt, fallen weg."""
    for slide, source_slide in zip(slides, source):
        slide.setdefault("bullets", [])
        slide.pop("layout", None)
        layout = source_slide.get("layout")
        if layout is not None:
            slide["layout"] = layout
        if layout != "comparison":
            slide.pop("columns", None)
        if layout == "code":
            slide["examples"] = []
        shows_text = layout is None or LAYOUT_RULES[layout].has_text
        if not shows_text or not slide.get("body_text"):
            slide.pop("body_text", None)


def _align_with_outline(content: object, outline: list[dict]) -> object:
    """Modelle liefern manchmal auch Folien anderer Batches oder formulieren Titel um. Die Gliederung gilt."""
    if not isinstance(content, list) or not all(isinstance(slide, dict) for slide in content):
        return content
    titles = [(item["position"], item["title"]) for item in outline]
    return [
        {**slide, "title": title}
        for slide in content for position, title in titles
        if slide.get("position") == position
    ]


async def generate_valid_slides_content(
    db: Session,
    request_id: UUID,
    language: str,
    outline: list[dict],
    base_context: dict,
    max_attempts: int = 3,
    custom_prompt: Optional[str] = None,
    stage_runner: Optional[StageRunner] = None,
    llm_provider: Optional[LLMProvider] = None,
    content_mode: str = DEFAULT_CONTENT_MODE,
    *,
    full_outline: list[dict] | None = None,
) -> list[dict]:
    runner = run_stage if stage_runner is None else stage_runner
    context = dict(base_context)
    context["content_mode"] = content_mode
    context["outline_data"] = json.dumps(outline, ensure_ascii=False, indent=2)
    context["full_outline_data"] = (
        context["outline_data"] if full_outline is None
        else json.dumps(full_outline, ensure_ascii=False, indent=2)
    )

    last_error: Exception | None = None

    for attempt in range(1, max_attempts + 1):
        llm_response = await runner(
            db=db,
            request_id=request_id,
            stage="SLIDES_CONTENT",
            language=language,
            context=context,
            custom_prompt=custom_prompt,
            llm_provider=llm_provider,
        )

        try:
            content = _align_with_outline(parse_json_with_formulas(llm_response), outline)
            validate_slides_content(content, outline, content_mode)
            apply_layouts(content, outline)
            return content

        except (LLMJSONError, SlidesContentValidationError) as e:
            last_error = e
            context["previous_error"] = str(e)
            context["attempt"] = attempt

    raise last_error
