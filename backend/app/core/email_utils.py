from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from pydantic import EmailStr

from ..config import settings
from .auth_utils import RESET_LINK_MINUTES, VERIFICATION_LINK_LIFETIME

APP_NAME = "AI-LV Assistant"

conf = ConnectionConfig(
    MAIL_USERNAME=settings.smtp_user,
    MAIL_PASSWORD=settings.smtp_password,
    MAIL_FROM=settings.mail_from,
    MAIL_FROM_NAME=APP_NAME,
    MAIL_PORT=settings.smtp_port,
    MAIL_SERVER=settings.smtp_host,
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True,
)

async def _send_email(to: EmailStr, subject: str, body: str) -> None:
    message = MessageSchema(
        subject=f"{APP_NAME}: {subject}", recipients=[to], body=body, subtype="plain",
    )
    await FastMail(conf).send_message(message)


async def send_reset_email(to: EmailStr, token: str) -> None:
    await _send_email(to, "Passwort zurücksetzen", (
        "Guten Tag,\n\n"
        f"für Ihr Konto bei {APP_NAME} wurde ein neues Passwort angefordert. "
        "Über diesen Link können Sie es festlegen:\n\n"
        f"{settings.frontend_base_url}/reset-password?token={token}\n\n"
        f"Der Link gilt {RESET_LINK_MINUTES} Minuten und nur einmal.\n\n"
        "Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren. "
        "Ihr Passwort bleibt dann unverändert.\n"
    ))


async def send_verification_email(to: EmailStr, token: str) -> None:
    hours = int(VERIFICATION_LINK_LIFETIME.total_seconds() // 3600)
    await _send_email(to, "E-Mail-Adresse bestätigen", (
        "Guten Tag,\n\n"
        f"mit dieser Adresse wurde ein Konto bei {APP_NAME} erstellt. "
        "Bitte bestätigen Sie sie über diesen Link:\n\n"
        f"{settings.frontend_base_url}/verify-email?token={token}\n\n"
        f"Der Link gilt {hours} Stunden.\n\n"
        "Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren.\n"
    ))
