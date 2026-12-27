from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from pydantic import EmailStr

from ..config import settings
from .auth_utils import RESET_LINK_MINUTES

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

async def send_reset_email(to: EmailStr, token: str):
    reset_link = f"{settings.frontend_base_url}/reset-password?token={token}"

    message = MessageSchema(
        subject=f"{APP_NAME}: Passwort zurücksetzen",
        recipients=[to],
        body=(
            "Guten Tag,\n\n"
            f"für Ihr Konto bei {APP_NAME} wurde ein neues Passwort angefordert. "
            "Über diesen Link können Sie es festlegen:\n\n"
            f"{reset_link}\n\n"
            f"Der Link gilt {RESET_LINK_MINUTES} Minuten und nur einmal.\n\n"
            "Wenn Sie das nicht waren, können Sie diese E-Mail ignorieren. "
            "Ihr Passwort bleibt dann unverändert.\n"
        ),
        subtype="plain",
    )

    fm = FastMail(conf)
    await fm.send_message(message)