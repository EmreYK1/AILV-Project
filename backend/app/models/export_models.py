from typing import Literal

from pydantic import BaseModel, Field

from .generate_models import MAX_QUESTION_COUNT, GeneratedQuestion

QuestionExportFormat = Literal["pdf", "exam", "moodle"]


class EditedQuestionsExportRequest(BaseModel):
    format: QuestionExportFormat
    questions: list[GeneratedQuestion] = Field(min_length=1, max_length=MAX_QUESTION_COUNT)
