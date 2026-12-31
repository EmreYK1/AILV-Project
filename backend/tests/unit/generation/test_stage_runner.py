from unittest.mock import Mock
from uuid import uuid4

from app.services.generation import stage_runner


async def test_custom_prompt_reaches_model_without_template_evaluation():
    provider = Mock()
    sent = []

    async def complete(prompt):
        sent.append(prompt)
        return "[]"

    provider.complete = complete

    await stage_runner.run_stage(
        db=Mock(), request_id=uuid4(), stage="SKELETON", language="de",
        context={"topic": "Netze"},
        custom_prompt="{{ topic }} {{ topic.upper() }} {% if topic %}x{% endif %}",
        llm_provider=provider,
    )

    assert sent == ["Netze {{ topic.upper() }} {% if topic %}x{% endif %}"]
