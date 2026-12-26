"""Vremenska prognoza sa Open-Meteo API-ja (bez ključa).

Dokumentacija: https://open-meteo.com/en/docs
"""
import math
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeoutError
from datetime import date, datetime, timezone

import requests
from flask import current_app

from .circuit_breaker import CircuitBreaker

FORECAST_DAYS = 5
# Dan sa manje ispravnih sati nema pouzdan prosek ni promenu pritiska.
MIN_HOURS = 12

# Najviše 3 sekunde za povezivanje i 5 sekundi bez ijednog novog podatka.
TIMEOUT = (3, 5)
# Najviše 8 sekundi za ceo poziv, i kad odgovor stiže deo po deo.
TOTAL_TIMEOUT = 8

# Naziv kod Open-Meteo -> naziv u našem API-ju.
FIELDS = {
    "temperature_2m": "temperature",
    "wind_speed_10m": "wind_speed",
    "wind_direction_10m": "wind_direction",
    "pressure_msl": "pressure",
}


class WeatherError(Exception):
    """Prognoza nije preuzeta.

    api_failed je False kad kvar nije do API-ja: odbio je naš zahtev (4xx) ili nije ni pozvan.
    """

    def __init__(self, message, api_failed=True):
        super().__init__(message)
        self.api_failed = api_failed


breaker = CircuitBreaker("weather")

# Poziv ide u posebnoj niti, da bismo čekanje mogli da prekinemo posle TOTAL_TIMEOUT.
executor = ThreadPoolExecutor(max_workers=4)


def get_weather(latitude, longitude):
    """Poziva API ako circuit breaker dozvoljava i javlja mu ishod."""
    permit = breaker.allow_request()

    if permit is None:
        raise WeatherError("Circuit breaker je otvoren, API nije pozvan.", api_failed=False)

    try:
        weather = fetch_weather(latitude, longitude)
    except WeatherError as error:
        if error.api_failed:
            breaker.record_failure(permit)
        else:
            breaker.record_success(permit)  # odgovor 4xx znači da API radi
        raise

    breaker.record_success(permit)
    return weather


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
        response = download(current_app.config["WEATHER_API_URL"], params)
        response.raise_for_status()  # odgovor 4xx ili 5xx postaje izuzetak
        data = response.json()

        return {
            "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "current": {name: number(data["current"][field]) for field, name in FIELDS.items()},
            "days": summarize_days(data["hourly"]),
        }
    except requests.HTTPError as error:
        status = error.response.status_code
        # 429 znači previše zahteva: i tada treba napraviti pauzu.
        raise WeatherError(f"API je vratio {status}.", api_failed=status >= 500 or status == 429) from error
    except requests.RequestException as error:
        raise WeatherError(f"API nije dostupan: {error}") from error
    except FutureTimeoutError as error:
        raise WeatherError(f"API nije odgovorio za {TOTAL_TIMEOUT} s.") from error
    except (KeyError, TypeError, ValueError, IndexError, OverflowError) as error:
        raise WeatherError(f"Neispravan odgovor API-ja: {error!r}") from error


def download(url, params):
    """requests ograničava samo pojedinačna čekanja, pa se ukupno vreme meri ovde."""
    future = executor.submit(requests.get, url, params=params, timeout=TIMEOUT)

    try:
        return future.result(timeout=TOTAL_TIMEOUT)
    except FutureTimeoutError:
        future.cancel()  # ako poziv još nije ni počeo, neće se izvršiti
        raise


def number(value):
    """Propušta samo prave brojeve. Tekst, null, true i NaN znače neispravan odgovor."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"nije broj: {value!r}")
    return value


def summarize_days(hourly):
    """Od vrednosti po satima pravi jedan zbirni podatak za svaki dan."""
    times = hourly["time"]

    if any(len(hourly[field]) != len(times) for field in FIELDS):
        raise ValueError("nizovi po satima nisu iste dužine")

    hours_by_day = {}

    for index, time in enumerate(times):
        hour = {name: hourly[field][index] for field, name in FIELDS.items()}

        # API može da vrati null za sat za koji nema podatak.
        if None in hour.values():
            continue

        day = time[:10]  # "2026-12-25T14:00" -> "2026-12-25"
        date.fromisoformat(day)  # ValueError ako nije datum
        hours_by_day.setdefault(day, []).append({name: number(hour[name]) for name in hour})

    if len(hours_by_day) != FORECAST_DAYS or min(map(len, hours_by_day.values())) < MIN_HOURS:
        raise ValueError("nema dovoljno podataka za svih pet dana")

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
