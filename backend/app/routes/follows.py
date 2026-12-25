"""Praćenje lokacija.

    POST, DELETE  /api/locations/<id>/follow
    GET           /api/users/me/follows
"""
from flask import Blueprint

bp = Blueprint("follows", __name__, url_prefix="/api")
