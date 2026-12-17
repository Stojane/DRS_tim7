"""KOMENTARI (osnovno za KT) - zaduzen: Dimitrije

Rute (dogovor, vidi README):
    GET  /api/locations/<id>/comments   -> lista komentara lokacije
    POST /api/locations/<id>/comments   -> {title, text} (+ opciono slika), bilo koji prijavljen korisnik

Mejl autoru lokacije pri novom komentaru je deo kasnije celine (posle KT1).
"""
from flask import Blueprint

bp = Blueprint("comments", __name__, url_prefix="/api")
