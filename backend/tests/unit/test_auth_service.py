"""
Unit-Tests für app.services.auth.auth_service

Der echte E-Mail-Versand wird durch FakeEmailSender ersetzt,
damit kein SMTP-Server kontaktiert wird.
"""

import pytest
from fastapi import BackgroundTasks

from tests.fakes.fake_email_sender import FakeEmailSender


# ---------------------------------------------------------------------------
# Fixture: Fake für send_reset_email
# ---------------------------------------------------------------------------

@pytest.fixture
def fake_email(monkeypatch):
    """Ersetzt auth_service.send_reset_email durch FakeEmailSender."""
    fake = FakeEmailSender()
    monkeypatch.setattr(
        "app.services.auth.auth_service.send_reset_email",
        fake,
    )
    return fake


async def _request_reset(db_session, email):
    from app.services.auth.auth_service import request_password_reset

    background_tasks = BackgroundTasks()
    request_password_reset(db_session, email, background_tasks)
    await background_tasks()


# ---------------------------------------------------------------------------
# request_password_reset – E-Mail wird korrekt versendet
# ---------------------------------------------------------------------------

async def test_request_password_reset_sends_email_to_correct_recipient(
    db_session, user_factory, fake_email
):
    """Eine Reset-E-Mail wird an die E-Mail-Adresse des Users gesendet."""
    user = user_factory()
    await _request_reset(db_session, user.email)

    assert fake_email.called_once(), "Es wurde nicht genau eine E-Mail gesendet."
    to, _token = fake_email.last_call()
    assert to == user.email


async def test_request_password_reset_token_from_email_is_accepted(
    db_session, user_factory, fake_email
):
    """Mit dem Token aus der E-Mail lässt sich das Passwort setzen."""
    from app.core.auth_utils import verify_password
    from app.services.auth.auth_service import reset_password_with_token

    user = user_factory()
    await _request_reset(db_session, user.email)

    _to, email_token = fake_email.last_call()

    reset_password_with_token(db_session, email_token, "Neues-Passwort-456!")

    db_session.refresh(user)
    assert verify_password("Neues-Passwort-456!", user.password_hash)


# ---------------------------------------------------------------------------
# request_password_reset – unbekannte E-Mail-Adresse
# ---------------------------------------------------------------------------

async def test_request_password_reset_unknown_email_sends_no_email(
    db_session, fake_email
):
    """Bei unbekannter E-Mail wird keine E-Mail gesendet (kein User-Enumeration-Leak)."""
    await _request_reset(db_session, "nobody@example.invalid")

    assert fake_email.was_not_called(), "Es wurde eine E-Mail an eine unbekannte Adresse gesendet."


# ---------------------------------------------------------------------------
# request_password_reset – Fehler beim E-Mail-Versand
# ---------------------------------------------------------------------------

async def test_request_password_reset_email_failure_is_logged(
    db_session, user_factory, fake_email, caplog
):
    """Ein Fehler im E-Mail-Versand steht im Log und bricht nichts ab."""
    fake_email.set_failure(RuntimeError("SMTP nicht erreichbar"))
    user = user_factory()

    await _request_reset(db_session, user.email)

    assert "SMTP nicht erreichbar" in caplog.text


# ---------------------------------------------------------------------------
# send_reset_email – Reset-Link aus der Konfiguration
# ---------------------------------------------------------------------------

async def test_send_reset_email_uses_configured_frontend_base_url(monkeypatch):
    """Der Link in der Reset-Mail verwendet die konfigurierte Basis-URL."""
    from app.core import email_utils

    sent_messages = []

    class FakeFastMail:
        def __init__(self, config):
            pass

        async def send_message(self, message):
            sent_messages.append(message)

    monkeypatch.setattr(email_utils, "FastMail", FakeFastMail)
    monkeypatch.setattr(
        email_utils.settings, "frontend_base_url", "https://ailv.example.com"
    )

    await email_utils.send_reset_email("user@example.com", "test-token")

    assert len(sent_messages) == 1
    assert (
        "https://ailv.example.com/reset-password?token=test-token"
        in sent_messages[0].body
    )
    assert "15 Minuten" in sent_messages[0].body
    assert sent_messages[0].subject == "AI-LV Assistant: Passwort zurücksetzen"
