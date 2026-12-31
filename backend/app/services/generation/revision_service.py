import logging
from uuid import UUID

from sqlalchemy.orm import Session

from ...core.exceptions import ContentValidationError, LLMAPIError, LLMJSONError
from ...models.generate_models import GenerateRequest
from ..json_utils import parse_json_array, to_json_lines
from ..llm_provider import LLMProvider
from ..validators.content_validator import validate_question
from .choice_shuffler import shuffle_choices
from .fact_check_service import apply_fact_check, has_fact_check_context
from .stage_runner import StageRunner, run_stage

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
REVISE_STAGE = "REVISE"
STAGE_LABEL = "Fragen werden überarbeitet"
_CONTENT_FIELDS = ("stem", "choices", "correct_index", "correct_indices", "answer", "rationale")


def _to_revision(item: object, pending: dict[int, dict], instruction: str | None) -> tuple[int, dict]:
    number = item.get("number") if isinstance(item, dict) else None
    if type(number) is not int or number not in pending:
        raise ContentValidationError(f"Item has invalid number '{number}'")

    original = pending[number]
    # Nur eine Anmerkung kann einen anderen Fragetyp oder eine andere Schwierigkeit verlangen.
    source = {**original, **item} if instruction else original
    revision = {
        "type": source["type"],
        "difficulty": source["difficulty"],
        **{field: item.get(field) for field in _CONTENT_FIELDS},
    }
    validate_question(revision, label=f"Question {number}")
    return number, shuffle_choices(revision)


async def revise_questions(
    db: Session,
    request_id: UUID,
    req: GenerateRequest,
    questions: list[dict],
    other_stems: list[str],
    instruction: str | None,
    stage_runner: StageRunner = run_stage,
    llm_provider: LLMProvider | None = None,
) -> tuple[dict[UUID, dict], UUID]:
    """Neue Fassungen, zugeordnet über die ID der bisherigen Frage, und die ID des letzten Prompts."""
    call = {"db": db, "request_id": request_id, "language": req.language.value, "llm_provider": llm_provider}
    numbered = dict(enumerate(questions, start=1))
    context = {
        "topic": req.topic,
        "language": req.language.value,
        "instruction": instruction,
        "other_questions": "\n".join(f"- {stem}" for stem in other_stems),
        "context_text": req.context_text,
        "upload_context": req.upload_context,
    }
    revisions: dict[int, dict] = {}
    prompt_id: UUID | None = None
    last_error: Exception | None = None

    for attempt in range(1, MAX_ATTEMPTS + 1):
        pending = {number: question for number, question in numbered.items() if number not in revisions}
        if not pending:
            break
        context["questions_raw"] = to_json_lines([
            {
                "number": number,
                "type": question["type"],
                "difficulty": question["difficulty"],
                **{field: question[field] for field in _CONTENT_FIELDS if question[field] is not None},
            }
            for number, question in pending.items()
        ])
        try:
            response = await stage_runner(stage=REVISE_STAGE, context=context, **call)
            items = parse_json_array(response)
        except LLMAPIError as e:
            last_error = e
            continue
        except (LLMJSONError, ContentValidationError) as e:
            last_error = e
            context.update(previous_error=str(e), attempt=attempt)
            continue

        problems = []
        for item in items:
            try:
                number, revision = _to_revision(item, pending, instruction)
            except ContentValidationError as e:
                problems.append(str(e))
                continue
            revisions[number] = revision
            prompt_id = response.prompt_id
        last_error = ContentValidationError("; ".join(problems) or "Response does not contain all questions")
        context.update(previous_error=str(last_error), attempt=attempt)

    if not revisions:
        raise last_error
    if len(revisions) < len(questions):
        logger.warning("REVISE (request %s): %s of %s questions", request_id, len(revisions), len(questions))

    revised = [revisions[number] for number in sorted(revisions)]
    if has_fact_check_context(req.context_text, req.upload_context):
        revised = await apply_fact_check(
            questions=revised,
            context_text=req.context_text,
            upload_context=req.upload_context,
            stage_runner=stage_runner,
            **call,
        )
    return {numbered[number]["id"]: revision for number, revision in zip(sorted(revisions), revised)}, prompt_id
