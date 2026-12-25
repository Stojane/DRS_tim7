"""Profil autora i najbolje ocenjeni autori.

    GET  /api/authors/<id>
    GET  /api/authors/top
"""
from flask import Blueprint

bp = Blueprint("authors", __name__, url_prefix="/api")
