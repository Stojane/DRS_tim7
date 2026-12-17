"""PROFIL I ADMINISTRACIJA KORISNIKA - zaduzen: Vladimir

Rute (dogovor, vidi README):
    GET    /api/users/me              -> {user}
    PUT    /api/users/me              -> izmena svih podataka profila (validacija!)
    PUT    /api/users/me/image        -> upload slike (multipart/form-data, polje "image")
    GET    /api/users/<id>/image      -> vraca sliku (send_file iz BLOB-a)
    GET    /api/admin/users           -> lista svih korisnika (samo ADMIN)
    DELETE /api/admin/users/<id>      -> brisanje naloga (samo ADMIN, vidi README: brisanje)

Ocene i omiljene (takodje Vladimir):
    POST   /api/locations/<id>/rating     body {value: 1..5}  (autor ne ocenjuje svoju lokaciju)
    POST   /api/locations/<id>/favorite   -> dodaj u omiljene
    DELETE /api/locations/<id>/favorite   -> ukloni iz omiljenih
    GET    /api/users/me/favorites        -> moje omiljene lokacije
"""
from flask import Blueprint

bp = Blueprint("users", __name__, url_prefix="/api")
