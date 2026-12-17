"""Zajednicki alati za zastitu ruta. Koriste ih SVI.

Primer:
    from app.utils.auth import role_required, get_current_user
    from app.models import Role

    @bp.post("/locations")
    @role_required(Role.AUTHOR)
    def create_location():
        user = get_current_user()
        ...

    @bp.get("/users/me")
    @login_required
    def me():
        return get_current_user().to_dict()

Identitet u JWT-u (sub) je ID korisnika kao string.
Ulogu NE citamo iz tokena nego iz baze, jer admin moze da je promeni
dok je token jos vazeci (npr. odobri zahtev za autora).
"""
from functools import wraps

from flask import jsonify
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from ..extensions import db
from ..models import User


def get_current_user():
    """Vraca trenutno prijavljenog korisnika (User) ili None."""
    identity = get_jwt_identity()
    if identity is None:
        return None
    return db.session.get(User, int(identity))


def login_required(fn):
    """Ruta zahteva bilo kog prijavljenog korisnika."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        verify_jwt_in_request()
        if get_current_user() is None:
            return jsonify({"message": "Korisnik ne postoji."}), 401
        return fn(*args, **kwargs)

    return wrapper


def role_required(*roles):
    """Ruta zahteva prijavljenog korisnika sa jednom od navedenih uloga."""

    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if user is None:
                return jsonify({"message": "Korisnik ne postoji."}), 401
            if user.role not in roles:
                return jsonify({"message": "Nemate pravo pristupa."}), 403
            return fn(*args, **kwargs)

        return wrapper

    return decorator
