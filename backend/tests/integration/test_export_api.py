from urllib.parse import unquote

import pytest

from app.models.job_models import JOB_TYPE_GENERATE_SLIDES
from app.persistence.slides_repo import create_slide_deck

TOPIC = 'Netze – "Teil" 1/2'


def _filenames(response) -> tuple[str, str]:
    assert response.status_code == 200, response.text
    _, ascii_part, utf8_part = response.headers["content-disposition"].split("; ")
    return ascii_part.removeprefix("filename="), unquote(utf8_part.removeprefix("filename*=UTF-8''"))


@pytest.mark.parametrize(("path", "suffix"), [
    ("pdf", "_fragen.pdf"),
    ("pdf/exam", "_klausur.pdf"),
    ("moodle", "_moodle.xml"),
])
def test_question_exports_accept_special_characters_in_topic(
    client, db_session, two_users, finalized_archive_factory, job_factory, path, suffix,
):
    owner = two_users[0]
    request_id = finalized_archive_factory(owner["user"], topic=TOPIC)["request_id"]
    job = job_factory(owner["user"], status="completed")
    job.result_data = {"request_id": str(request_id), "questions": []}
    db_session.commit()

    for url in (f"/api/archive/{request_id}/export/{path}", f"/api/jobs/{job.id}/export/{path}"):
        ascii_name, full_name = _filenames(client.get(url, headers=owner["headers"]))
        assert ascii_name == f'"Netze____Teil__1_2{suffix}"'
        assert full_name == f"Netze_–__Teil__1_2{suffix}"


def test_slide_job_export_accepts_special_characters_in_topic(
    client, db_session, two_users, finalized_archive_factory, job_factory,
):
    owner = two_users[0]
    request_id = finalized_archive_factory(owner["user"], topic=TOPIC)["request_id"]
    job = job_factory(owner["user"], status="completed", job_type=JOB_TYPE_GENERATE_SLIDES)
    job.result_data = {"request_id": str(request_id), "slides": []}
    db_session.commit()

    response = client.get(f"/api/jobs/{job.id}/export/pptx", headers=owner["headers"])

    assert _filenames(response)[1] == "Netze_–__Teil__1_2_folien.pptx"


@pytest.mark.parametrize("with_request", [True, False])
def test_deck_export_works_by_deck_id(client, db_session, two_users, test_generation_request, with_request):
    owner = two_users[0]
    deck = create_slide_deck(
        db_session, user_id=owner["user"].id, name=TOPIC,
        slides_data=[{"position": 1, "title": "Titel", "bullets": ["a"]}],
        request_id=test_generation_request.id if with_request else None,
    )

    response = client.get(f"/api/archive/{deck.id}/export/pptx", headers=owner["headers"])

    assert _filenames(response)[1] == "Netze_–__Teil__1_2_folien.pptx"


EDITED_QUESTION = {
    "question": "Geänderte Frage?", "type": "SCQ", "difficulty": "easy",
    "choices": ["Ja", "Nein"], "correct_index": 1,
}


@pytest.fixture
def question_job(db_session, two_users, finalized_archive_factory, job_factory):
    owner = two_users[0]["user"]
    request_id = finalized_archive_factory(owner, topic=TOPIC)["request_id"]
    job = job_factory(owner, status="completed")
    job.result_data = {"request_id": str(request_id), "questions": [{"question": "Alte Frage?", "type": "SCQ"}]}
    db_session.commit()
    return job


@pytest.mark.parametrize(("export_format", "suffix"), [
    ("pdf", "_fragen.pdf"), ("exam", "_klausur.pdf"), ("moodle", "_moodle.xml"),
])
def test_edited_questions_can_be_exported_without_saving(client, two_users, question_job, export_format, suffix):
    response = client.post(
        f"/api/jobs/{question_job.id}/export",
        json={"format": export_format, "questions": [EDITED_QUESTION]}, headers=two_users[0]["headers"],
    )

    assert _filenames(response)[1] == f"Netze_–__Teil__1_2{suffix}"
    if export_format == "moodle":
        assert "Geänderte Frage?" in response.text
        assert "Alte Frage?" not in response.text
    else:
        assert response.content.startswith(b"%PDF")


def test_incomplete_edited_question_is_named_in_the_export_error(client, two_users, question_job):
    questions = [EDITED_QUESTION, {**EDITED_QUESTION, "question": "  "}]

    response = client.post(
        f"/api/jobs/{question_job.id}/export",
        json={"format": "pdf", "questions": questions}, headers=two_users[0]["headers"],
    )

    assert response.status_code == 422
    assert response.json()["detail"].startswith("Frage 2 ist unvollständig")


def test_edited_export_of_a_foreign_job_is_rejected(client, two_users, question_job):
    response = client.post(
        f"/api/jobs/{question_job.id}/export",
        json={"format": "pdf", "questions": [EDITED_QUESTION]}, headers=two_users[1]["headers"],
    )

    assert response.status_code == 403
