"""Statistika i PDF izveštaj za administratora.

    GET  /api/admin/stats
    GET  /api/admin/report
"""
from flask import Blueprint

bp = Blueprint("reports", __name__, url_prefix="/api")
