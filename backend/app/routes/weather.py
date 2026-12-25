"""Prognoza za ribolov.

    GET  /api/locations/<id>/forecast
"""
from flask import Blueprint, current_app, jsonify

from ..extensions import db
from ..models import Location
from ..utils.auth import login_required
from ..utils.cache import cache_get, cache_set
from ..utils.weather import WeatherError, get_weather

bp = Blueprint("weather", __name__, url_prefix="/api")

# Prognoza se ne menja često, pa se 30 minuta koristi bez novog poziva API-ja.
FRESH_TTL = 30 * 60
# Rezerva kad API ne radi. Starija od 24 sata više nije korisna.
LAST_TTL = 24 * 60 * 60


@bp.get("/locations/<int:location_id>/forecast")
@login_required
def get_forecast(location_id):
    location = db.session.get(Location, location_id)

    if location is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    # Ključ sadrži koordinate, a ne ID: kad se lokacija pomeri, stara prognoza ne važi.
    place = f"{location.latitude}:{location.longitude}"
    fresh_key = f"cache:weather:fresh:{place}"
    last_key = f"cache:weather:last:{place}"

    # 1. Sveža prognoza iz keša
    forecast = cache_get(fresh_key)
    if forecast is not None:
        return jsonify({**forecast, "stale": False})

    # 2. Poziv API-ja (ako ga circuit breaker dozvoljava) i upis u keš
    try:
        forecast = get_weather(location.latitude, location.longitude)
        cache_set(fresh_key, forecast, FRESH_TTL)
        cache_set(last_key, forecast, LAST_TTL)
        return jsonify({**forecast, "stale": False})
    except WeatherError as error:
        current_app.logger.warning("Prognoza nije preuzeta. %s", error)

    # 3. API ne radi: poslednja sačuvana prognoza, uz oznaku da je stara
    forecast = cache_get(last_key)
    if forecast is not None:
        return jsonify({**forecast, "stale": True})

    # 4. Nema ni rezerve
    return jsonify(message="Prognoza trenutno nije dostupna."), 503
