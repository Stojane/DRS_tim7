from datetime import datetime

from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import AuthorRequest, AuthorRequestStatus, Role, User
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.validation import clean_str
from ..utils.mail import send_email_async
from .ws import notify_admins

bp = Blueprint(
    "author_requests",
    __name__,
    url_prefix="/api/author-requests",
)


def request_data(item):
    data = item.to_dict()
    data["user"] = {
        "id": item.user.id,
        "first_name": item.user.first_name,
        "last_name": item.user.last_name,
        "email": item.user.email,
    }
    return data


def lock_author_request(request_id):
    item = db.session.get(AuthorRequest, request_id)

    if item is None:
        return None, None

    # Zakljucavamo prvo korisnika, pa zahtev.
    user = db.session.get(
        User,
        item.user_id,
        with_for_update=True,
        populate_existing=True,
    )

    if user is None:
        return None, None

    item = db.session.get(
        AuthorRequest,
        request_id,
        with_for_update=True,
        populate_existing=True,
    )

    return item, user


@bp.post("")
@role_required(Role.FISHERMAN)
def create_request():
    user = db.session.get(
        User,
        get_current_user().id,
        with_for_update=True,
        populate_existing=True,
    )

    if user is None or user.role != Role.FISHERMAN:
        return jsonify(message="Nemate pravo pristupa."), 403

    existing = AuthorRequest.query.filter_by(
        user_id=user.id,
        status=AuthorRequestStatus.PENDING,
    ).with_for_update().first()

    if existing:
        return jsonify(
            message="Već imate zahtev na čekanju."
        ), 409

    item = AuthorRequest(user_id=user.id)

    db.session.add(item)
    db.session.commit()

    data = request_data(item)
    notify_admins(data)

    return jsonify(data), 201


@bp.get("/me")
@login_required
def my_request():
    item = AuthorRequest.query.filter_by(
        user_id=get_current_user().id
    ).order_by(AuthorRequest.id.desc()).first()

    return jsonify(item.to_dict() if item else None)


@bp.get("")
@role_required(Role.ADMIN)
def list_requests():
    items = AuthorRequest.query.order_by(
        AuthorRequest.id.desc()
    ).all()

    return jsonify([request_data(item) for item in items])


@bp.post("/<int:request_id>/approve")
@role_required(Role.ADMIN)
def approve_request(request_id):
    item, user = lock_author_request(request_id)

    if item is None:
        return jsonify(message="Zahtev nije pronađen."), 404

    if item.status != AuthorRequestStatus.PENDING:
        return jsonify(message="Zahtev je već obrađen."), 409

    if user.role != Role.FISHERMAN:
        return jsonify(
            message="Korisnik više nije ribolovac."
        ), 409

    item.status = AuthorRequestStatus.APPROVED
    item.decided_at = datetime.utcnow()

    user.role = Role.AUTHOR

    db.session.commit()

    send_email_async(
        user.email,
        "Zahtev za ulogu autora je odobren",
        "Vaš zahtev je odobren. Sada možete objavljivati lokacije.",
    )

    return jsonify(request_data(item))


@bp.post("/<int:request_id>/reject")
@role_required(Role.ADMIN)
def reject_request(request_id):
    data = request.get_json(silent=True)
    reason = clean_str(data, "reason") if isinstance(data, dict) else ""

    if not reason or len(reason) > 2000:
        message = "Unesite razlog odbijanja do 2000 karaktera."
        return jsonify(
            message=message,
            errors={"reason": message},
        ), 400

    item, user = lock_author_request(request_id)

    if item is None:
        return jsonify(message="Zahtev nije pronađen."), 404

    if item.status != AuthorRequestStatus.PENDING:
        return jsonify(message="Zahtev je već obrađen."), 409

    item.status = AuthorRequestStatus.REJECTED
    item.reason = reason
    item.decided_at = datetime.utcnow()

    db.session.commit()

    send_email_async(
        user.email,
        "Zahtev za ulogu autora je odbijen",
        f"Vaš zahtev je odbijen.\nRazlog: {reason}",
    )

    return jsonify(request_data(item))