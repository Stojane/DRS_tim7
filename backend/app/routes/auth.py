"""AUTENTIFIKACIJA - zaduzen: Feki

Rute (dogovor, vidi README):
    POST /api/auth/register   -> 201 {user}           (8 polja + lozinka, uloga je uvek FISHERMAN)
    POST /api/auth/login      -> 200 {access_token, user}
    POST /api/auth/logout     -> 200                  (token na crnu listu u Redis-u do isteka)
    GET  /api/auth/me         -> 200 {user}

TODO:
  - validacija svih polja na serveru (email format, datum, pol iz Gender.ALL, duzina lozinke...)
  - user.set_password(...) pri registraciji
  - create_access_token(identity=str(user.id))
  - Redis: brojanje neuspelih prijava, posle 3 -> blokada 15 min (kljuc sa TTL-om)
  - Redis: crna lista tokena (kljuc po jti, TTL = preostalo trajanje tokena)
  - registrovati @jwt.token_in_blocklist_loader (from app.extensions import jwt)
"""
from flask import Blueprint, jsonify

from ..utils.auth import get_current_user, login_required

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@bp.get("/me")
@login_required
def me():
    return jsonify(get_current_user().to_dict())
