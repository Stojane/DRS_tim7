"""Izrada PDF-a iz običnog rečnika, u procesu odvojenom od Flask-a."""
import logging
import multiprocessing
import os
from io import BytesIO
from pathlib import Path
from queue import Empty
from xml.sax.saxutils import escape

REPORT_TIMEOUT = 30
FONT_NAME = "DejaVu Sans"
FONT_PATH = Path(__file__).resolve().parent.parent / "assets" / "DejaVuSans.ttf"


class ReportError(Exception):
    """Proces je završio bez ispravnog PDF-a."""


def render_pdf(data):
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table

    pdfmetrics.registerFont(TTFont(FONT_NAME, str(FONT_PATH)))
    output = BytesIO()
    document = SimpleDocTemplate(
        output, pagesize=A4, title="Izveštaj o ribolovu",
        leftMargin=48, rightMargin=48, topMargin=52, bottomMargin=48,
    )
    navy = colors.HexColor("#163452")
    text = ParagraphStyle("Text", fontName=FONT_NAME, fontSize=11, leading=17, textColor=navy)
    title = ParagraphStyle("Title", parent=text, fontSize=22, leading=28, spaceAfter=6)
    heading = ParagraphStyle("Section", parent=text, fontSize=15, leading=22, spaceAfter=8)
    header = ParagraphStyle("Header", parent=text, textColor=colors.white)

    def paragraph(value, style=text):
        return Paragraph(escape(str(value)), style)

    content = [
        paragraph("Izveštaj o ribolovu", title),
        paragraph(f"Datum izrade: {data['generated_at']}"),
        Spacer(1, 22),
        paragraph("Statistika platforme", heading),
        paragraph(f"Ukupno korisnika: {data['total_users']}"),
        paragraph(f"Autori: {data['authors']} · Ribolovci: {data['fishermen']}"),
        paragraph(f"Ukupno lokacija: {data['locations']}"),
        paragraph(f"Ukupno ulova: {data['catches']}"),
        paragraph(f"Najčešće ulovljena vrsta: {data['most_caught_species'] or 'Nema zabeleženih ulova.'}"),
        Spacer(1, 22),
        paragraph("Najbolje ocenjeni autori", heading),
    ]

    if data["top_authors"]:
        rows = [[paragraph(label, header) for label in ("Mesto", "Autor", "Prosečna ocena", "Ocenjene lokacije")]]
        for rank, author in enumerate(data["top_authors"], start=1):
            average = f"{author['average_rating']:.2f}".replace(".", ",")
            name = f"{author['first_name']} {author['last_name']}"
            rows.append([paragraph(value) for value in (rank, name, average, author["rated_locations"])])

        content.append(Table(
            rows, colWidths=(50, 191, 115, 132), repeatRows=1, hAlign="LEFT",
            style=[
                ("BACKGROUND", (0, 0), (-1, 0), navy),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#edf3f9"), colors.white]),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 8),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ],
        ))
    else:
        content.append(paragraph("Još nema ocenjenih autora."))

    document.build(content)
    return output.getvalue()


def report_worker(data, result_queue):
    try:
        pdf = render_pdf(data)
    except Exception:
        logging.getLogger(__name__).exception("Izrada PDF izveštaja nije uspela.")
        result_queue.put(None)
        return

    print(f"[PDF] Izveštaj je napravljen u procesu PID={os.getpid()} (server PID={os.getppid()}).", flush=True)
    result_queue.put(pdf)


def generate_report(data):
    context = multiprocessing.get_context("spawn")
    result_queue = context.Queue(maxsize=1)
    process = context.Process(target=report_worker, args=(data, result_queue))
    try:
        process.start()
        # Rezultat se čita pre join-a jer red mora biti ispražnjen pre izlaska procesa.
        pdf = result_queue.get(timeout=REPORT_TIMEOUT)
        if pdf is None:
            raise ReportError("Proces nije napravio PDF.")
        return pdf
    except Empty as error:
        if process.is_alive():
            process.terminate()
        raise TimeoutError("Isteklo je vreme za izradu PDF izveštaja.") from error
    finally:
        result_queue.close()
        if process.pid is not None:
            process.join(timeout=1)
            if process.is_alive():
                process.terminate()
                process.join(timeout=1)
            if process.is_alive():
                process.kill()
                process.join(timeout=1)
        if not process.is_alive():
            process.close()
