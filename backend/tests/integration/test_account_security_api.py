"""Konten, Passwort-Reset und Gültigkeit von Anmeldungen."""
import pytest

from app.core.auth_utils import create_access_token
from app.models.sql_models import PasswordResetToken, User
from app.services.auth import auth_service
from fakes.fake_email_sender import FakeEmailSender

PASSWORD = "Zebra-Tasse-123"
NEW_PASSWORD = "Neues-Passwort-456!"
UMLAUTS_72_BYTES = "äöüß" * 9


@pytest.fixture
def emails(monkeypatch):
    fake = FakeEmailSender()
    monkeypatch.setattr(auth_service, "send_reset_email", fake)
    return fake


def _register(client, **changes):
    return client.post("/api/auth/register", json={
        "username": "emma", "email": "Emma@Example.com", "password": PASSWORD, **changes,
    })


def _request_reset(client, emails, email) -> str:
    assert client.post("/api/auth/forgot-password", json={"email": email}).status_code == 200
    return emails.last_call()[1]


def _reset(client, token, password=NEW_PASSWORD):
    return client.post("/api/auth/reset-password", json={"token": token, "new_password": password})


def test_email_is_unique_and_resettable_in_any_spelling(client, db_session, emails):
    assert _register(client).json()["email"] == "emma@example.com"

    response = _register(client, username="emma2", email="EMMA@example.COM")
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "auth_email_exists"

    assert _reset(client, _request_reset(client, emails, "eMMa@EXAMPLE.com")).status_code == 200


def test_reset_finds_account_stored_before_the_migration(client, db_session, user_factory, emails):
    user_factory(email="Alt@Example.com")

    assert _reset(client, _request_reset(client, emails, "alt@example.com")).status_code == 200


@pytest.mark.parametrize("changes, status", [
    ({"username": ""}, 422),
    ({"username": "   "}, 422),
    ({"username": "x" * 101}, 422),
    ({"username": "x" * 100}, 200),
    ({"username": "nul\x00"}, 422),
    ({"username": "emma@example.com"}, 422),
    ({"username": "em@ma"}, 422),
    ({"password": UMLAUTS_72_BYTES + "ä"}, 422),
    ({"password": UMLAUTS_72_BYTES}, 200),
])
def test_registration_limits(client, db_session, changes, status):
    assert _register(client, **changes).status_code == status
    assert db_session.query(User).count() == (1 if status == 200 else 0)


def test_username_is_unique_and_usable_in_any_spelling(client, db_session):
    assert _register(client, username=" Emma ").json()["username"] == "Emma"

    response = _register(client, username="eMMA", email="andere@example.com")
    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "auth_username_exists"

    login = client.post("/api/auth/login", json={"username": "emma ", "password": PASSWORD})
    assert login.status_code == 200


def test_login_checks_a_password_for_unknown_users_too(client, db_session, monkeypatch):
    checked = []
    monkeypatch.setattr(
        auth_service, "verify_password", lambda *args: checked.append(args) or False,
    )

    response = client.post("/api/auth/login", json={"username": "niemand", "password": "x"})

    assert response.status_code == 401
    assert checked == [("x", None)]


@pytest.mark.parametrize("taken, code", [
    ({"username": "emma", "email": "andere@example.com"}, "auth_username_exists"),
    ({"username": "EMMA", "email": "andere@example.com"}, "auth_username_exists"),
    ({"username": "andere", "email": "emma@example.com"}, "auth_email_exists"),
])
def test_parallel_registration_returns_conflict(client, db_session, monkeypatch, taken, code):
    def hash_while_other_request_registers(password):
        db_session.add(User(**taken, password_hash="x"))
        db_session.commit()
        return "x"

    monkeypatch.setattr(auth_service, "hash_password", hash_while_other_request_registers)

    response = _register(client)

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == code
    assert db_session.query(User).count() == 1


def test_new_reset_link_replaces_the_older_one(client, test_user, emails):
    first = _request_reset(client, emails, test_user.email)
    second = _request_reset(client, emails, test_user.email)

    assert _reset(client, first).status_code == 400
    assert _reset(client, second).status_code == 200
    assert _reset(client, second).status_code == 400


def test_password_change_ends_sessions_and_reset_links(client, two_users, test_password, emails):
    owner, other = two_users
    reset_token = _request_reset(client, emails, owner["user"].email)

    response = client.put(
        "/api/auth/password", headers=owner["headers"],
        json={"current_password": test_password, "new_password": NEW_PASSWORD},
    )

    assert response.status_code == 200
    assert client.get("/api/courses", headers=owner["headers"]).status_code == 401
    assert client.get("/api/courses", headers=other["headers"]).status_code == 200
    assert _reset(client, reset_token).status_code == 400


def test_new_password_must_differ_from_the_current_one(client, two_users, test_password):
    headers = two_users[0]["headers"]

    response = client.put(
        "/api/auth/password", headers=headers,
        json={"current_password": test_password, "new_password": test_password},
    )

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "auth_password_unchanged"
    assert client.get("/api/courses", headers=headers).status_code == 200


def test_reset_link_is_not_readable_in_the_database(client, db_session, test_user, emails):
    token = _request_reset(client, emails, test_user.email)

    stored = db_session.query(PasswordResetToken).one().token

    assert stored != token
    assert _reset(client, stored).status_code == 400
    assert _reset(client, token).status_code == 200


def test_password_reset_ends_sessions(client, two_users, emails):
    owner = two_users[0]

    assert _reset(client, _request_reset(client, emails, owner["user"].email)).status_code == 200

    assert client.get("/api/courses", headers=owner["headers"]).status_code == 401
    login = client.post(
        "/api/auth/login", json={"username": owner["user"].username, "password": NEW_PASSWORD},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert client.get("/api/courses", headers=headers).status_code == 200


def test_too_long_password_leaves_reset_link_usable(client, test_user, emails):
    token = _request_reset(client, emails, test_user.email)

    response = _reset(client, token, "x" * 73)

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "auth_password_too_long"
    assert _reset(client, token, UMLAUTS_72_BYTES).status_code == 200


def test_forgot_password_answers_the_same_when_sending_fails(client, db_session, test_user, emails, caplog):
    emails.set_failure(RuntimeError("SMTP nicht erreichbar"))

    known = client.post("/api/auth/forgot-password", json={"email": test_user.email})
    unknown = client.post("/api/auth/forgot-password", json={"email": "niemand@example.com"})

    assert (known.status_code, known.json()) == (unknown.status_code, unknown.json())
    assert known.status_code == 200
    assert "SMTP nicht erreichbar" in caplog.text
    assert db_session.query(PasswordResetToken).count() == 1


@pytest.mark.parametrize("claims", [{}, {"sub": "abc", "pwd": "x"}, {"sub": "abc"}])
def test_token_with_invalid_user_id_is_rejected(client, claims):
    headers = {"Authorization": f"Bearer {create_access_token(claims)}"}

    assert client.get("/api/courses", headers=headers).status_code == 401


COMMON_PASSWORDS = [
    "12345678", "1234-5678", "aaaaaaaa", "Passwort", "passwort2026!", "Qwertz123", "Emma1234", "!emma!!!",
]


@pytest.mark.parametrize("password", COMMON_PASSWORDS)
def test_registration_rejects_passwords_that_are_easy_to_guess(client, db_session, password):
    response = _register(client, password=password)

    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "auth_password_too_common"
    assert db_session.query(User).count() == 0


def test_change_and_reset_reject_passwords_that_are_easy_to_guess(client, two_users, test_password, emails):
    owner = two_users[0]

    change = client.put(
        "/api/auth/password", headers=owner["headers"],
        json={"current_password": test_password, "new_password": "Passwort1"},
    )
    reset = _reset(client, _request_reset(client, emails, owner["user"].email), "Passwort1")

    for response in (change, reset):
        assert response.status_code == 422
        assert response.json()["detail"]["code"] == "auth_password_too_common"


def test_validation_errors_do_not_repeat_the_input(client):
    response = _register(client, password="kurz")
    assert response.status_code == 422
    assert "kurz" not in response.text

    broken_emoji = client.post(
        "/api/auth/login", content=b'{"username": "\\ud83d", "password": "x"}',
        headers={"Content-Type": "application/json"},
    )
    assert broken_emoji.status_code == 422


@pytest.fixture
def confirmations(client, monkeypatch):
    fake = FakeEmailSender()
    monkeypatch.setattr(auth_service, "send_verification_email", fake)
    return fake


@pytest.fixture
def new_user(client, confirmations):
    assert _register(client).json()["email_verified"] is False
    login = client.post("/api/auth/login", json={"username": "emma", "password": PASSWORD})
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _is_verified(client, headers) -> bool:
    return client.get("/api/auth/me", headers=headers).json()["email_verified"]


def _verify(client, token):
    return client.post("/api/auth/verify-email", json={"token": token})


def test_registration_sends_a_link_that_confirms_the_address(client, confirmations, new_user):
    to, token = confirmations.last_call()
    assert to == "emma@example.com"

    assert _verify(client, token).status_code == 200
    assert _is_verified(client, new_user)
    # Mailprogramme öffnen Links manchmal selbst, der zweite Aufruf darf nicht scheitern.
    assert _verify(client, token).status_code == 200


def test_registration_succeeds_when_the_confirmation_cannot_be_sent(client, confirmations, caplog):
    confirmations.set_failure(RuntimeError("SMTP nicht erreichbar"))

    assert _register(client).status_code == 200
    assert "SMTP nicht erreichbar" in caplog.text


def test_login_token_and_confirmation_token_are_not_interchangeable(client, confirmations, new_user):
    login_token = new_user["Authorization"].removeprefix("Bearer ")

    assert _verify(client, login_token).status_code == 400
    assert _verify(client, "kaputt").status_code == 400
    headers = {"Authorization": f"Bearer {confirmations.last_call()[1]}"}
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_expired_confirmation_link_is_rejected(client, monkeypatch, confirmations):
    from datetime import timedelta
    monkeypatch.setattr("app.core.auth_utils.VERIFICATION_LINK_LIFETIME", timedelta(minutes=-1))
    _register(client)

    assert _verify(client, confirmations.last_call()[1]).status_code == 400


def test_confirmation_can_be_sent_again_and_reports_failure(client, confirmations, new_user, monkeypatch):
    from app.config import settings
    monkeypatch.setattr(settings, "verification_email_rate_limit_per_user", 2)

    assert client.post("/api/auth/verification-email", headers=new_user).status_code == 200
    assert len(confirmations.calls) == 2

    confirmations.set_failure(RuntimeError("SMTP nicht erreichbar"))
    failed = client.post("/api/auth/verification-email", headers=new_user)
    assert failed.status_code == 502
    assert failed.json()["detail"]["code"] == "auth_email_not_sent"

    assert client.post("/api/auth/verification-email", headers=new_user).status_code == 429


def _change_email(client, headers, email="richtig@example.com", password=PASSWORD):
    return client.put("/api/auth/email", headers=headers, json={"email": email, "current_password": password})


def test_unconfirmed_address_can_be_corrected(client, confirmations, new_user, emails):
    old_link = confirmations.last_call()[1]
    old_reset = _request_reset(client, emails, "emma@example.com")

    assert _change_email(client, new_user, "Richtig@Example.com").json()["email"] == "richtig@example.com"

    assert _verify(client, old_link).status_code == 400
    assert _reset(client, old_reset).status_code == 400
    to, token = confirmations.last_call()
    assert to == "richtig@example.com"
    assert _verify(client, token).status_code == 200
    assert _change_email(client, new_user, "neu@example.com").status_code == 409


def test_address_change_needs_password_and_free_address(client, confirmations, new_user, test_user):
    assert _change_email(client, new_user, password="falsch").status_code == 400

    taken = _change_email(client, new_user, test_user.email)
    assert taken.status_code == 409
    assert taken.json()["detail"]["code"] == "auth_email_exists"
    assert client.get("/api/auth/me", headers=new_user).json()["email"] == "emma@example.com"


def test_password_reset_confirms_the_address(client, confirmations, new_user, emails):
    _reset(client, _request_reset(client, emails, "emma@example.com"))

    login = client.post("/api/auth/login", json={"username": "emma", "password": NEW_PASSWORD})
    assert _is_verified(client, {"Authorization": f"Bearer {login.json()['access_token']}"})
