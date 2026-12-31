import asyncio
import logging
from collections.abc import Callable, Coroutine
from uuid import UUID

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from ..config import settings
from .llm_selection import create_provider
from ..persistence.job_repository import update_job
from ..persistence.archive_repo import get_questions_by_request_id
from ..persistence.generated_questions_repo import store_generated_questions, update_generated_questions
from ..persistence.generation_repo import create_generation_request_db
from ..models.archive_models import RegenerateQuestionsRequest
from ..models.generate_models import GenerateRequest
from ..models.slides_models import SlidesGenerateRequest
from .generation.duplicate_service import STAGE_LABEL as DUPLICATE_STAGE_LABEL, generate_duplicate_replacements
from .generation.orchestrator import generate_questions
from .generation.revision_service import REVISE_STAGE, STAGE_LABEL as REVISE_STAGE_LABEL, revise_questions
from .finalization.finalize_service import QUESTION_FIELDS
from .generation.slides_orchestrator import generate_slides, generate_slides_outline

logger = logging.getLogger(__name__)

BATCH_RETRY_MAX = 3


class JobCancelledError(Exception):
    pass


class BatchFailedError(Exception):
    """Ein Batch ist in allen Versuchen gescheitert; der letzte Fehler steht in __cause__."""


# Verhindert, dass ein Custom Prompt mit fest eingebautem count bei Mehrfach-Batches falsche Mengen vorgibt.
def _custom_prompts_for_batch(
    custom_prompts: dict[str, str] | None,
    *,
    batch_total: int,
    stage: str,
    count_placeholder: str,
) -> dict[str, str] | None:
    """Entfernt count-gebundene Custom Prompts ohne Platzhalter bei Mehrfach-Batches."""
    if not custom_prompts or batch_total <= 1:
        return custom_prompts

    prompt = custom_prompts.get(stage)
    if prompt is None or count_placeholder in prompt:
        return custom_prompts

    resolved = dict(custom_prompts)
    del resolved[stage]
    return resolved


def _compute_batches(total: int, batch_size: int) -> list[int]:
    full, remainder = divmod(total, batch_size)
    batches = [batch_size] * full
    if remainder:
        batches.append(remainder)
    return batches


def _apply_replacement(question: dict, replacement: dict | None) -> dict:
    if replacement is None:
        return question
    # Der Fragetext heißt im Job-Ergebnis "question", in der Datenbank "stem".
    content = {field: value for field, value in replacement.items() if field != "stem"}
    return {**question, **content, "question": replacement["stem"]}


async def _run_all_or_cancel(coroutines: list[Coroutine[None, None, None]]) -> None:
    """Bricht beim ersten Fehler die übrigen ab und wartet auf ihr Ende, bevor der Fehler weitergeht."""
    tasks = [asyncio.create_task(coroutine) for coroutine in coroutines]
    try:
        await asyncio.gather(*tasks)
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


async def run_question_batches(
    job_id: UUID,
    req: GenerateRequest,
    user_id: UUID,
    db: Session,
    on_progress,
    start_batch: int = 1,
    accumulated_questions: list | None = None,
    existing_request_id: UUID | None = None,
    *,
    before_write: Callable[[], None] | None = None,
) -> tuple[list, UUID]:
    llm_provider = create_provider(req)
    if accumulated_questions is None:
        accumulated_questions = []

    batches = _compute_batches(req.count, settings.question_batch_size)
    n = len(batches)
    # Die Batches kennen einander nicht. Ab zwei folgt deshalb als letzter Teil die Suche nach doppelten Fragen.
    part_total = n + 1 if n > 1 else n
    # Einmalig vor der Batch-Schleife berechnen, damit alle Batches dieselbe bereinigte Prompt-Map nutzen.
    batch_custom_prompts = _custom_prompts_for_batch(
        req.custom_prompts,
        batch_total=n,
        stage="SKELETON",
        count_placeholder="{{count}}",
    )

    if existing_request_id is None:
        db_req = create_generation_request_db(db, req, user_id)
        shared_request_id = db_req.id
    else:
        shared_request_id = existing_request_id

    def write_batch_status(**fields) -> None:
        if before_write is not None:
            before_write()
        update_job(db, job_id, **fields)

    store_options = {"before_store": before_write} if before_write is not None else {}

    # Lokale Modelle rechnen auf einer GPU. Gleichzeitige Anfragen würden dort nur warten und ins Zeitlimit laufen.
    concurrency = 1 if req.provider == "ollama" else settings.question_batch_concurrency
    slots = asyncio.Semaphore(concurrency)
    batch_progress = {i: 100 if i < start_batch else 0 for i in range(1, n + 1)}
    retrying_batches: set[int] = set()

    # Die Anzeige kennt nur einen laufenden Teil. Der Fortschritt aller Batches wird deshalb zusammengezählt.
    def overall_progress() -> tuple[int, int]:
        done = sum(batch_progress.values())
        current = min(done // 100 + 1, n)
        return current, done - (current - 1) * 100

    def write_overall_status(**fields) -> None:
        current, progress = overall_progress()
        write_batch_status(
            batch_current=current,
            batch_total=part_total,
            progress=progress,
            batch_retrying=bool(retrying_batches),
            **fields,
        )

    # Alle Batches nutzen dieselbe Session. Das geht, weil sie nur beim Warten auf die KI wechseln
    # und bis dahin jede Änderung gespeichert ist.
    async def run_batch(i: int, batch_size: int) -> None:
        last_stage_label = "Initialisierung"

        def on_batch_progress(progress: int, stage_label: str) -> None:
            nonlocal last_stage_label
            last_stage_label = stage_label
            batch_progress[i] = progress
            write_overall_status()
            # Prüft auch, ob der Nutzer abgebrochen hat.
            on_progress(overall_progress()[1], stage_label)

        async with slots:
            write_overall_status(stage_label="Grundstruktur wird erstellt")

            for attempt in range(1, BATCH_RETRY_MAX + 1):
                try:
                    response = await generate_questions(
                        req.model_copy(update={"count": batch_size}),
                        db,
                        user_id=user_id,
                        on_progress=on_batch_progress,
                        existing_request_id=shared_request_id,
                        custom_prompts=batch_custom_prompts,
                        llm_provider=llm_provider,
                        **store_options,
                    )
                    break
                # Abbruch durch den Nutzer sofort nach oben durchreichen, kein Retry.
                except JobCancelledError:
                    raise
                except Exception as e:
                    if before_write is not None or isinstance(e, SQLAlchemyError):
                        db.rollback()
                    logger.warning("Job %s: batch %s, attempt %s failed", job_id, i, attempt, exc_info=True)

                    if attempt == BATCH_RETRY_MAX:
                        raise BatchFailedError(
                            f"Batch {i} von {n} konnte nach {BATCH_RETRY_MAX} Versuchen nicht "
                            f"abgeschlossen werden (Schritt '{last_stage_label}'): {str(e)}"
                        ) from e

                    batch_progress[i] = 0
                    retrying_batches.add(i)
                    write_overall_status(
                        stage_label=(
                            f"Teil {i} von {part_total} fehlgeschlagen – wird erneut generiert "
                            f"(Versuch {attempt} von {BATCH_RETRY_MAX})"
                        ),
                    )

            batch_progress[i] = 100
            retrying_batches.discard(i)
            # In der Reihenfolge der Fertigstellung, damit sich in der Vorschau nichts verschiebt.
            accumulated_questions.extend(q.model_dump(mode="json") for q in response.questions)
            write_overall_status(
                result_data={
                    "request_id": str(shared_request_id),
                    "questions": accumulated_questions,
                },
            )

    await _run_all_or_cancel([
        run_batch(i, batch_size) for i, batch_size in enumerate(batches, start=1) if i >= start_batch
    ])

    if n > 1:
        write_batch_status(
            batch_current=part_total,
            batch_total=part_total,
            progress=0,
            stage_label=DUPLICATE_STAGE_LABEL,
        )
        replacements = await generate_duplicate_replacements(
            db, shared_request_id, req, accumulated_questions, on_progress, llm_provider=llm_provider,
        )
        if replacements:
            if before_write is not None:
                before_write()
            update_generated_questions(db, shared_request_id, replacements)
            accumulated_questions = [
                _apply_replacement(question, replacements.get(question["id"]))
                for question in accumulated_questions
            ]
            write_batch_status(
                result_data={
                    "request_id": str(shared_request_id),
                    "questions": accumulated_questions,
                },
            )

    return accumulated_questions, shared_request_id


async def run_question_revision(
    job_id: UUID,
    req: GenerateRequest,
    user_id: UUID,
    db: Session,
    on_progress: Callable[[int, str], None],
    existing_request_id: UUID,
    *,
    before_write: Callable[[], None],
    revision: RegenerateQuestionsRequest,
) -> tuple[list[dict], UUID]:
    llm_provider = create_provider(req)
    stored = get_questions_by_request_id(db, existing_request_id)
    stems = {question.id: question.stem for question in stored}
    originals = [
        {"id": question.id, **{field: getattr(question, field) for field in QUESTION_FIELDS}}
        for question in stored if question.id in set(revision.question_ids)
    ]
    size = settings.question_batch_size
    packages = [originals[start:start + size] for start in range(0, len(originals), size)]
    drafts = []

    for i, package in enumerate(packages, start=1):
        before_write()
        update_job(
            db, job_id, batch_current=i, batch_total=len(packages), progress=0, stage_label=REVISE_STAGE_LABEL,
        )
        package_ids = {question["id"] for question in package}
        revisions, prompt_id = await revise_questions(
            db, existing_request_id, req, package,
            other_stems=[stem for question_id, stem in stems.items() if question_id not in package_ids],
            instruction=revision.instruction,
            llm_provider=llm_provider,
        )
        # Das nächste Paket soll die neuen Fassungen kennen, nicht die abgelösten.
        stems.update({question_id: question["stem"] for question_id, question in revisions.items()})
        before_write()
        stored_drafts = store_generated_questions(
            db, request_id=existing_request_id, prompt_id=prompt_id, stage=REVISE_STAGE,
            questions=list(revisions.values()),
        )
        drafts += [
            {"id": str(draft.id), "target_question_id": str(question_id)}
            for question_id, draft in zip(revisions, stored_drafts)
        ]
        on_progress(100, REVISE_STAGE_LABEL)

    return drafts, existing_request_id


async def run_slide_batches(
    job_id: UUID,
    req: SlidesGenerateRequest,
    user_id: UUID,
    db: Session,
    on_progress,
    start_batch: int = 1,
    accumulated_slides: list | None = None,
    existing_request_id: UUID | None = None,
) -> tuple[list, UUID]:
    if accumulated_slides is None:
        accumulated_slides = []

    slide_batch_size = settings.slide_batch_size
    batches = _compute_batches(req.slide_count, slide_batch_size)
    n = len(batches)
    last_stage_label = "Initialisierung"
    # Einmal pro Auftrag: alle Batches und Wiederholungen nutzen denselben Anbieter.
    llm_provider = create_provider(req)
    custom_prompts = req.custom_prompts or {}

    # Außerhalb der Retry-Schleife definiert, damit last_stage_label korrekt per nonlocal aktualisiert wird.
    def on_progress_wrapped(progress: int, stage_label: str) -> None:
        nonlocal last_stage_label
        last_stage_label = stage_label
        on_progress(progress, stage_label)

    if existing_request_id is None:
        from ..models.generate_models import GenerateRequest as GR
        base_req = GR(
            topic=req.topic,
            language=req.language,
            count=1,
            context_text=req.context_text,
            upload_context=req.upload_context,
            upload_document_id=req.upload_document_id,
        )
        db_req = create_generation_request_db(
            db, base_req, user_id=user_id,
            request_type="slides",
            slide_count=req.slide_count,
        )
        shared_request_id = db_req.id
    else:
        shared_request_id = existing_request_id

    first_batch = max(1, start_batch)
    if first_batch > n:
        return accumulated_slides, shared_request_id

    update_job(
        db, job_id, batch_current=first_batch, batch_total=n, progress=0,
        stage_label="Gliederung wird erstellt",
    )
    outline = await generate_slides_outline(
        req, db, shared_request_id,
        custom_prompt=custom_prompts.get("SLIDES_OUTLINE"),
        llm_provider=llm_provider,
    )
    on_progress_wrapped(33, "Gliederung wird erstellt")

    for i, batch_size in enumerate(batches[first_batch - 1:], start=first_batch):
        if i > first_batch:
            update_job(
                db, job_id, batch_current=i, batch_total=n, progress=0,
                stage_label="Folieninhalte werden generiert",
            )

        offset = (i - 1) * slide_batch_size
        batch_outline = outline[offset:offset + batch_size]
        batch_req = req.model_copy(update={"slide_count": batch_size})

        last_error = None

        for attempt in range(1, BATCH_RETRY_MAX + 1):
            try:
                response = await generate_slides(
                    batch_req,
                    db,
                    user_id=user_id,
                    on_progress=on_progress_wrapped,
                    existing_request_id=shared_request_id,
                    custom_prompts=custom_prompts,
                    llm_provider=llm_provider,
                    outline=batch_outline,
                    full_outline=outline,
                )

            # Abbruch durch den Nutzer sofort nach oben durchreichen, kein Retry.
            except JobCancelledError:
                raise
            except Exception as e:
                if isinstance(e, SQLAlchemyError):
                    db.rollback()
                last_error = e
                logger.warning("Job %s: batch %s, attempt %s failed", job_id, i, attempt, exc_info=True)

                if attempt < BATCH_RETRY_MAX:
                    update_job(
                        db, job_id,
                        batch_retrying=True,
                        progress=0,
                        stage_label=(
                            f"Teil {i} von {n} fehlgeschlagen – wird erneut generiert "
                            f"(Versuch {attempt} von {BATCH_RETRY_MAX})"
                        ),
                    )
            else:
                last_error = None
                break

        if last_error is not None:
            raise BatchFailedError(
                f"Batch {i} von {n} konnte nach {BATCH_RETRY_MAX} Versuchen nicht "
                f"abgeschlossen werden (Schritt '{last_stage_label}'): {str(last_error)}"
            ) from last_error

        accumulated_slides.extend(slide.model_dump(mode="json") for slide in response.slides)
        accumulated_slides.sort(key=lambda slide: slide["position"])
        update_job(
            db, job_id,
            batch_retrying=False,
            result_data={
                "request_id": str(shared_request_id),
                "slides": accumulated_slides.copy(),
            },
        )

    return accumulated_slides, shared_request_id
