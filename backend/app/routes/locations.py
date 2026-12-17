"""RIBOLOVNE LOKACIJE - zaduzen: Uros

Rute (dogovor, vidi README):
    GET    /api/locations             -> lista lokacija
    GET    /api/locations/<id>        -> detalji (+ prosecna ocena, broj omiljenih)
    POST   /api/locations             -> nova lokacija (samo AUTHOR)
    PUT    /api/locations/<id>        -> izmena (samo vlasnik)
    DELETE /api/locations/<id>        -> brisanje (samo vlasnik)

Kad admin obrise autora, njegove lokacije se brisu automatski (ondelete="CASCADE"
na locations.user_id), vidi README: Brisanje korisnika.
    PUT    /api/locations/<id>/image  -> upload slike (samo vlasnik)
    GET    /api/locations/<id>/image  -> slika

Model Location napraviti PRVO (models/location.py, tabela "locations") i dodati ga u
models/__init__.py, jer ocene, omiljene i komentari imaju strani kljuc na locations.id.
"""
from flask import Blueprint

bp = Blueprint("locations", __name__, url_prefix="/api/locations")
