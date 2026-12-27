from ..core.exceptions import ContentValidationError
from ..models.export_models import QuestionExportFormat
from ..models.generate_models import GeneratedQuestion
from .moodle_export_service import build_moodle_xml
from .pdf_export_service import build_questions_pdf, build_questions_pdf_exam
from .validators.content_validator import validate_question


def build_edited_export(
    questions: list[GeneratedQuestion], topic: str, export_format: QuestionExportFormat,
) -> tuple[bytes, str, str]:
    """Gibt Inhalt, Medientyp und Namensendung der Datei zurück."""
    items = [{**q.model_dump(), "stem": q.question} for q in questions]
    for number, item in enumerate(items, start=1):
        try:
            validate_question(item, label=f"Question {number}")
        except ContentValidationError as exc:
            raise ContentValidationError(
                f"Frage {number} ist unvollständig. Bitte füllen Sie Fragetext und Antworten aus."
            ) from exc

    if export_format == "moodle":
        return build_moodle_xml(items, topic).encode("utf-8"), "application/xml", "_moodle.xml"
    if export_format == "exam":
        return build_questions_pdf_exam(items, topic), "application/pdf", "_klausur.pdf"
    return build_questions_pdf(items, topic), "application/pdf", "_fragen.pdf"
