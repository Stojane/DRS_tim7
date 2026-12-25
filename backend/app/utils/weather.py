"""Vremenska prognoza sa Open-Meteo API-ja (bez ključa).

Dokumentacija: https://open-meteo.com/en/docs
"""
from datetime import datetime, timezone

import requests
from flask import current_app

FORECAST_DAYS = 5

# Najviše 3 sekunde za povezivanje i 5 sekundi za čekanje odgovora.
TIMEOUT = (3, 5)

# Naziv kod Open-Meteo -> naziv u našem API-ju.
FIELDS = {
    "temperature_2m": "temperature",
    "wind_speed_10m": "wind_speed",
    "wind_direction_10m": "wind_direction",
    "pressure_msl": "pressure",
}


class WeatherError(Exception):
    """Prognoza nije preuzeta: API ne radi, kasni ili je odgovor neispravan."""


def fetch_weather(latitude, longitude):
    """Poziva API i vraća trenutne uslove i podatke po danima."""
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "timezone": "auto",
        "forecast_days": FORECAST_DAYS,
        "current": ",".join(FIELDS),
        "hourly": ",".join(FIELDS),
    }

    current_app.logger.info("Open-Meteo poziv: %s, %s", latitude, longitude)

    try:
        response = requests.get(
            current_app.config["WEATHER_API_URL"], params=params, timeout=TIMEOUT
        )
        response.raise_for_status()  # odgovor 4xx ili 5xx postaje izuzetak
        data = response.json()

        return {
            "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "current": {name: data["current"][field] for field, name in FIELDS.items()},
            "days": summarize_days(data["hourly"]),
        }
    except requests.RequestException as error:
        raise WeatherError(f"API nije dostupan: {error}") from error
    except (KeyError, TypeError, ValueError, IndexError) as error:
        raise WeatherError(f"Neispravan odgovor API-ja: {error!r}") from error


def summarize_days(hourly):
    """Od vrednosti po satima pravi jedan zbirni podatak za svaki dan."""
    hours_by_day = {}

    for index, time in enumerate(hourly["time"]):
        hour = {name: hourly[field][index] for field, name in FIELDS.items()}

        # API može da vrati null za sat za koji nema podatak.
        if None not in hour.values():
            day = time[:10]  # "2026-12-25T14:00" -> "2026-12-25"
            hours_by_day.setdefault(day, []).append(hour)

    if not hours_by_day:
        raise ValueError("nema podataka po satima")

    return [summarize_day(day, hours) for day, hours in hours_by_day.items()]


def summarize_day(day, hours):
    temperatures = [hour["temperature"] for hour in hours]
    pressures = [hour["pressure"] for hour in hours]
    windiest = max(hours, key=lambda hour: hour["wind_speed"])

    return {
        "date": day,
        "temperature": round(sum(temperatures) / len(temperatures), 1),
        # Najjači vetar u toku dana i pravac u tom satu.
        "wind_speed": windiest["wind_speed"],
        "wind_direction": windiest["wind_direction"],
        "pressure": round(sum(pressures) / len(pressures), 1),
        "pressure_change": round(max(pressures) - min(pressures), 1),
    }
