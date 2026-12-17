"""AUTENTIFIKACIJA - zaduzen: Feki

Rute (dogovor, vidi README):
    POST /api/auth/register   -> 201 {user}           (8 polja + lozinka, uloga je uvek FISHERMAN)
    POST /api/auth/login      -> 200 {access_token, user}
    POST /api/auth/logout     -> 200                  (token na crnu listu u Redis-u do isteka)
    GET  /api/auth/me         -> 200 {user}

TODO:
  - create_access_token(identity=str(user.id))
  - Redis: brojanje neuspelih prijava, posle 3 -> blokada 15 min (kljuc sa TTL-om)
  - Redis: crna lista tokena (kljuc po jti, TTL = preostalo trajanje tokena)
  - registrovati @jwt.token_in_blocklist_loader (from app.extensions import jwt)
"""
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..models import Role, User
from ..utils.auth import get_current_user, login_required
from ..utils.validation import validate_password, validate_profile_fields

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def validation_error(errors):
    """400 odgovor: opsta poruka + greske po poljima (frontend ih prikazuje ispod polja)."""
    return jsonify({"message": "Podaci nisu ispravni.", "errors": errors}), 400


@bp.post("/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"message": "Zahtev mora sadržati JSON podatke."}), 400

    values, errors = validate_profile_fields(data)

    password = data.get("password")
    password_error = validate_password(password)
    if password_error:
        errors["password"] = password_error

    if errors:
        return validation_error(errors)

    if User.query.filter_by(email=values["email"]).first():
        return jsonify({"message": "Korisnik sa tim emailom već postoji.",
                        "errors": {"email": "Email je već zauzet."}}), 409

    # Uloga se NIKAD ne uzima iz zahteva: novi korisnik je uvek ribolovac
    user = User(role=Role.FISHERMAN, **values)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        # dva zahteva sa istim emailom u istom trenutku: unique indeks u bazi je poslednja odbrana
        db.session.rollback()
        return jsonify({"message": "Korisnik sa tim emailom već postoji.",
                        "errors": {"email": "Email je već zauzet."}}), 409

    return jsonify(user.to_dict()), 201


@bp.get("/me")
@login_required
def me():
    return jsonify(get_current_user().to_dict())
