import logging
import smtplib
from email.message import EmailMessage

from app.core.config import settings

logger = logging.getLogger(__name__)


def is_smtp_configured() -> bool:
    return bool(settings.SMTP_HOST and settings.SMTP_USER and settings.SMTP_PASSWORD)


def send_password_reset_email(recipient_email: str, reset_url: str, username: str) -> bool:
    """Send a password reset email via configured SMTP server. Returns True on success."""
    if not is_smtp_configured():
        logger.warning(
            "SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASSWORD missing). "
            "Password reset email for user '%s' was not dispatched.",
            username,
        )
        return False

    from_email = settings.SMTP_FROM_EMAIL or settings.SMTP_USER
    msg = EmailMessage()
    msg["Subject"] = "SENTINEL-X Password Reset Request"
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{from_email}>"
    msg["To"] = recipient_email

    expire_mins = settings.PASSWORD_RESET_EXPIRE_MINUTES
    text_body = (
        f"Hello {username},\n\n"
        f"We received a request to reset your SENTINEL-X account password.\n"
        f"Use the link below to set a new password (valid for {expire_mins} minutes, single-use):\n\n"
        f"{reset_url}\n\n"
        f"If you did not request this reset, you can safely ignore this email.\n\n"
        f"— SENTINEL-X Security Operations"
    )
    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #070b14; color: #e2e8f0; padding: 32px; border-radius: 12px;">
      <h2 style="color: #22d3ee; margin-top: 0;">SENTINEL-X Password Reset</h2>
      <p>Hello <strong>{username}</strong>,</p>
      <p>We received a request to reset your SENTINEL-X account password.</p>
      <p style="margin: 24px 0;">
        <a href="{reset_url}" style="background-color: #0891b2; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #94a3b8;">
        This link is single-use and expires in <strong>{expire_mins} minutes</strong>.
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
    """
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    if settings.SMTP_PORT == 465 and not settings.SMTP_USE_TLS:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    else:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            server.ehlo()
            if settings.SMTP_USE_TLS:
                server.starttls()
                server.ehlo()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)

    return True
