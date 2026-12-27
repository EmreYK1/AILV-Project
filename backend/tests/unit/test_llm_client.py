from types import SimpleNamespace
from unittest.mock import AsyncMock

import httpx
import openai
import pytest

from app.core.exceptions import LLMAPIError
from app.services.llm_client import OpenAILLMProvider

REQUEST = httpx.Request("POST", "https://ki.invalid/v1/chat/completions")


def _status_error(error_type, status_code):
    return error_type(
        "interner Anbietertext", response=httpx.Response(status_code, request=REQUEST), body=None,
    )


@pytest.mark.parametrize("error, expected", [
    (_status_error(openai.InternalServerError, 503), "überlastet"),
    (_status_error(openai.RateLimitError, 429), "Anfragelimit"),
    (_status_error(openai.AuthenticationError, 401), "API-Key"),
    (_status_error(openai.BadRequestError, 400), "abgelehnt"),
    (_status_error(openai.NotFoundError, 404), "meldet einen Fehler"),
    (openai.APITimeoutError(REQUEST), "nicht rechtzeitig"),
])
async def test_provider_errors_become_german_messages_with_technical_detail(error, expected):
    provider = OpenAILLMProvider(model="test-modell")
    create = AsyncMock(side_effect=error)
    provider._client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))

    with pytest.raises(LLMAPIError) as caught:
        await provider.complete("Prompt")

    assert expected in caught.value.message
    assert "interner Anbietertext" not in caught.value.message
    assert caught.value.detail == str(error)


@pytest.mark.parametrize("model, extra_body", [
    ("gpt-5", {"reasoning_effort": "none"}),
    ("gpt-6-mini", {"reasoning_effort": "none"}),
    ("gpt-4o", None),
    ("gemini-3.5-flash-lite", None),
])
async def test_only_newer_gpt_models_are_called_without_reasoning(model, extra_body):
    provider = OpenAILLMProvider(model=model)
    answer = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content="Antwort"))])
    create = AsyncMock(return_value=answer)
    provider._client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))

    assert await provider.complete("Prompt") == "Antwort"

    assert create.await_args.kwargs["extra_body"] == extra_body
