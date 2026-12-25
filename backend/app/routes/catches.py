"""Dnevnik ulova.

    GET, POST    /api/locations/<id>/catches
    GET          /api/users/me/catches
    PUT, DELETE  /api/catches/<id>
    GET          /api/catches/<id>/image
"""
from flask import Blueprint

bp = Blueprint("catches", __name__, url_prefix="/api")
