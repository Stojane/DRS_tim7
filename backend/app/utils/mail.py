import os
import smtplib
import ssl
from email.message import EmailMessage
from multiprocessing import Process

from ..config import Config


def send_email(to, subject, body):
    message = EmailMessage()
    message["From"] = Config.MAIL_SENDER or Config.MAIL_USERNAME
    message["To"] = to
    message["Subject"] = subject
    message.set_content(body)

    try:
        with smtplib.SMTP(
            Config.MAIL_SERVER,
            Config.MAIL_PORT,
            timeout=15,
        ) as server:
            server.starttls(context=ssl.create_default_context())
            server.login(Config.MAIL_USERNAME, Config.MAIL_PASSWORD)
            server.send_message(message)

        print(f"[MAIL] Mejl je poslat. PID: {os.getpid()}", flush=True)

    except (smtplib.SMTPException, OSError) as exc:
        print(f"[MAIL] Greska pri slanju: {exc}", flush=True)


def send_email_async(to, subject, body):
    if to.lower().endswith("@drs.test"):
        return

    if not Config.MAIL_USERNAME or not Config.MAIL_PASSWORD:
        print("[MAIL] SMTP nije konfigurisan.", flush=True)
        return

    try:
        process = Process(target=send_email, args=(to, subject, body))
        process.start()

        print(f"[MAIL] Proces: {process.pid}, roditelj: {os.getpid()}", flush=True)

    except (OSError, RuntimeError) as exc:
        print(f"[MAIL] Greska pri pokretanju: {exc}", flush=True)