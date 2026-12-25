"""Prognoza za ribolov.

    GET  /api/locations/<id>/forecast
"""
from flask import Blueprint

bp = Blueprint("weather", __name__, url_prefix="/api")
