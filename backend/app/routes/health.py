from flask import Blueprint, jsonify
from sqlalchemy import text

from ..extensions import db, get_redis

bp = Blueprint("health", __name__, url_prefix="/api")


@bp.get("/health")
def health():
    """Provera da li Flask vidi bazu i Redis. Otvori http://localhost:5000/api/health"""
    status = {"flask": "ok"}
    code = 200
    try:
        db.session.execute(text("SELECT 1"))
        status["database"] = "ok"
    except Exception as e:  # noqa: BLE001
        status["database"] = f"greska: {e.__class__.__name__}"
        code = 503
    try:
        get_redis().ping()
        status["redis"] = "ok"
    except Exception as e:  # noqa: BLE001
        status["redis"] = f"greska: {e.__class__.__name__}"
        code = 503
    return jsonify(status), code
