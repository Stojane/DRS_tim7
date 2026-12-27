"""Statistika i preuzimanje PDF izveštaja za administratora."""
from datetime import datetime
from io import BytesIO
from zoneinfo import ZoneInfo

from flask import Blueprint, current_app, jsonify, send_file

from ..extensions import db
from ..models import Catch, Location, Role, User
from ..utils.auth import role_required
from ..utils.authors import get_top_authors
from ..utils.report import ReportError, generate_report

bp = Blueprint("reports", __name__, url_prefix="/api/admin")

# Naše vreme, bez obzira na to kako je podešen računar ili kontejner na kom server radi.
LOCAL_TIME = ZoneInfo("Europe/Belgrade")


def platform_stats():
    users = dict(db.session.execute(
        db.select(User.role, db.func.count()).group_by(User.role)
    ).all())
    return {
        "authors": users.get(Role.AUTHOR, 0),
        "fishermen": users.get(Role.FISHERMAN, 0),
        "locations": db.session.scalar(db.select(db.func.count()).select_from(Location)),
        "catches": db.session.scalar(db.select(db.func.count()).select_from(Catch)),
    }


@bp.get("/stats")
@role_required(Role.ADMIN)
def stats():
    response = jsonify(platform_stats())
    response.headers["Cache-Control"] = "no-store"
    return response


@bp.get("/report")
@role_required(Role.ADMIN)
def report():
    totals = platform_stats()
    most_caught = db.session.scalar(
        db.select(Catch.species)
        .group_by(Catch.species)
        .order_by(db.func.count().desc(), Catch.species)
        .limit(1)
    )
    now = datetime.now(LOCAL_TIME)
    data = {
        **totals,
        "total_users": totals["authors"] + totals["fishermen"],
        "top_authors": get_top_authors(5),
        "most_caught_species": most_caught,
        "generated_at": now.strftime("%d.%m.%Y. %H:%M"),
    }
    # Podaci su pročitani. Oslobodi vezu sa bazom dok poseban proces pravi PDF.
    db.session.remove()

    try:
        pdf = generate_report(data)
    except TimeoutError:
        current_app.logger.warning("Isteklo je vreme za izradu PDF izveštaja.", exc_info=True)
        return jsonify(message="Izrada PDF izveštaja je trajala predugo. Pokušajte ponovo."), 504
    except (ReportError, OSError, EOFError):
        current_app.logger.exception("Izrada PDF izveštaja nije uspela.")
        return jsonify(message="PDF izveštaj trenutno nije dostupan."), 503

    response = send_file(
        BytesIO(pdf), mimetype="application/pdf", as_attachment=True,
        download_name=f"izvestaj-{now.date().isoformat()}.pdf",
    )
    response.headers["Cache-Control"] = "no-store"
    return response
