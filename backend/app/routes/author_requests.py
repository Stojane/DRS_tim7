"""ZAHTEVI ZA ULOGU AUTORA - zaduzen: Dimitrije

Rute (dogovor, vidi README):
    POST /api/author-requests                 -> ribolovac salje zahtev (samo FISHERMAN, jedan aktivan)
    GET  /api/author-requests/me              -> status mog zahteva
    GET  /api/author-requests                 -> lista zahteva (samo ADMIN)
    POST /api/author-requests/<id>/approve    -> odobri (samo ADMIN) -> user.role = AUTHOR + mejl
    POST /api/author-requests/<id>/reject     -> body {reason} obavezan (samo ADMIN) + mejl

Mejl se salje iz zasebnog procesa (multiprocessing.Process, vezba 2), da ne blokira HTTP zahtev.
Admin dobija novi zahtev u realnom vremenu preko WebSocket-a (vidi routes/ws.py).
"""
from flask import Blueprint

bp = Blueprint("author_requests", __name__, url_prefix="/api/author-requests")
