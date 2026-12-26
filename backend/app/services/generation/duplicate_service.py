import json
import logging
import random
from uuid import UUID

from sqlalchemy.orm import Session

from ...core.exceptions import AppError, ContentValidationError, LLMJSONError
from ...models.generate_models import GenerateRequest
from ..json_utils import safe_parse_json
from ..llm_provider import LLMProvider
from ..validators.duplicate_validator import validate_replacement
from .choice_shuffler import shuffle_choices
from .fact_check_service import apply_fact_check, has_fact_check_context
from .stage_runner import StageRunner, run_stage

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 3
_CONTENT_FIELDS = ("stem", "choices", "correct_index", "correct_indices", "answer", "rationale")


def _correct_answer(question: dict) -> str | list[str]:
    if question["type"] == "SHORT_ANSWER":
        return question["answer"]
    if question["type"] == "MCQ":
        return [question["choices"][index] for index in question["correct_indices"]]
    return question["choices"][question["correct_index"]]


def _numbered_lines(questions: list[dict]) -> str:
    return "\n".join(
        json.dumps({
            "number": number,
            "type": question["type"],
            "difficulty": question["difficulty"],
            "question": question["question"],
            "correct_answer": _correct_answer(question),
        }, ensure_ascii=False)
        for number, question in enumerate(questions, start=1)
    )


def _parse_replacements(llm_response: str, questions: list[dict]) -> dict[str, dict]:
    data = safe_parse_json(llm_response)
    if not isinstance(data, dict) or not isinstance(data.get("replacements"), list):
        raise ContentValidationError("Response must be a JSON object with the array 'replacements'")

    replacements = {}
    for item in data["replacements"]:
        try:
            validate_replacement(item, questions)
        except ContentValidationError as e:
            # Eine unbrauchbare Ersatzfrage soll die brauchbaren nicht verwerfen.
            logger.info("DEDUPLICATE: replacement skipped: %s", e)
            continue
        original = questions[item["number"] - 1]
        replacements[original["id"]] = shuffle_choices({
            "type": original["type"],
            "difficulty": original["difficulty"],
            **{field: item.get(field) for field in _CONTENT_FIELDS},
        })
    return replacements


async def _request_replacements(
    db: Session,
    request_id: UUID,
    req: GenerateRequest,
    questions: list[dict],
    stage_runner: StageRunner,
    llm_provider: LLMProvider | None,
) -> dict[str, dict]:
    # Jeder Batch hat dieselbe Abfolge von Fragetypen. Ungemischt paart die KI die Fragen
    # nach ihrer Position (11 mit 1, 12 mit 2, ...) statt nach ihrem Inhalt.
    questions = random.sample(questions, len(questions))
    context = {
        "topic": req.topic,
        "language": req.language.value,
        "questions_raw": _numbered_lines(questions),
        "context_text": req.context_text,
        "upload_context": req.upload_context,
    }

    last_error: Exception | None = None
    for attempt in range(1, MAX_ATTEMPTS + 1):
        llm_response = await stage_runner(
            db=db,
            request_id=request_id,
            stage="DEDUPLICATE",
            language=req.language.value,
            context=context,
            llm_provider=llm_provider,
        )
        try:
            return _parse_replacements(llm_response, questions)
        except (LLMJSONError, ContentValidationError) as e:
            last_error = e
            context["previous_error"] = str(e)
            context["attempt"] = attempt

    raise last_error


async def generate_duplicate_replacements(
    db: Session,
    request_id: UUID,
    req: GenerateRequest,
    questions: list[dict],
    stage_runner: StageRunner = run_stage,
    llm_provider: LLMProvider | None = None,
) -> dict[str, dict]:
    """Neue Inhalte für inhaltlich doppelte Fragen, zugeordnet über die ID der ersetzten Frage."""
    try:
        replacements = await _request_replacements(db, request_id, req, questions, stage_runner, llm_provider)
    except AppError:
        # Die Fragen sind schon fertig: lieber doppelte darunter als ein gescheiterter Auftrag.
        logger.warning("DEDUPLICATE failed (request %s), keeping all questions", request_id, exc_info=True)
        return {}

    if not replacements or not has_fact_check_context(req.context_text, req.upload_context):
        return replacements
    checked = await apply_fact_check(
        db=db,
        request_id=request_id,
        language=req.language.value,
        questions=list(replacements.values()),
        context_text=req.context_text,
        upload_context=req.upload_context,
        stage_runner=stage_runner,
        llm_provider=llm_provider,
    )
    return dict(zip(replacements, checked))
