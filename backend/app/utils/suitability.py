"""Ocena povoljnosti za ribolov, od 0 do 100, za svaki dan prognoze.

    ocena = 0.40 * temperatura + 0.35 * vetar + 0.25 * pritisak

Svaki parametar prvo dobija od 0 do 100 poena, a između granica poeni se menjaju
ravnomerno. Dani se ocenjuju u zasebnim procesima (multiprocessing.Pool).
"""
import multiprocessing
import os

WORKERS = 2
TIMEOUT = 15

TEMPERATURE_WEIGHT = 0.40
WIND_WEIGHT = 0.35
PRESSURE_WEIGHT = 0.25

# Ispod ovoliko poena preporuka pominje i najslabiji parametar.
WEAK_POINTS = 70

ADVICE = {
    "GOOD": "Dobar dan za pecanje.",
    "MODERATE": "Uslovi su osrednji.",
    "POOR": "Bolje izaberite drugi dan.",
}
COLD = "Hladno je, pa je riba manje aktivna. Pecajte sredinom dana."
HOT = "Vruće je, pa pecajte rano ujutru ili uveče."
WINDY = "Duva jači vetar, izaberite zaklonjeno mesto."
UNSTABLE = "Pritisak se naglo menja, pa riba može slabije da grize."


class SuitabilityError(Exception):
    """Ocena nije izračunata: neispravni podaci ili procesi nisu završili na vreme."""


def rate_days(days):
    """Vraća iste dane, dopunjene ocenom, kategorijom i preporukom."""
    try:
        # spawn pravi nov, čist proces. Na Windows-u je to jedini način, a na Linux-u
        # je bezbedniji od podrazumevanog fork jer server radi sa više niti.
        with multiprocessing.get_context("spawn").Pool(WORKERS) as pool:
            return pool.map_async(rate_day, days, chunksize=1).get(timeout=TIMEOUT)
    except (multiprocessing.TimeoutError, OSError, KeyError, TypeError, ValueError) as error:
        raise SuitabilityError(f"Ocena nije izračunata: {error!r}") from error


def rate_day(day):
    """Izvršava se u procesu radniku. Mora biti na nivou modula da bi je proces našao."""
    temperature = day["temperature"]

    points = {
        "temperature": temperature_points(temperature),
        "wind": falling_points(day["wind_speed"], best=10, worst=40),
        "pressure": falling_points(day["pressure_change"], best=2, worst=12),
    }
    score = round(
        TEMPERATURE_WEIGHT * points["temperature"]
        + WIND_WEIGHT * points["wind"]
        + PRESSURE_WEIGHT * points["pressure"]
    )
    category = get_category(score)

    print(f"[OCENA] {day['date']}: {score}, PID: {os.getpid()}", flush=True)

    return {
        **day,
        "score": score,
        "category": category,
        "recommendation": get_recommendation(category, points, temperature),
    }


def falling_points(value, best, worst):
    """100 poena do granice best, 0 od granice worst, između ravnomerno opada."""
    share = (worst - value) / (worst - best)
    return 100 * min(max(share, 0), 1)


def temperature_points(temperature):
    """100 poena od 12 do 22 °C, 0 poena na -5 °C i niže ili 35 °C i više."""
    if temperature < 12:
        # Isto pravilo u drugom smeru: koliko je stepeni ispod 12.
        return falling_points(12 - temperature, best=0, worst=17)

    return falling_points(temperature, best=22, worst=35)


def get_category(score):
    if score >= 70:
        return "GOOD"
    if score >= 40:
        return "MODERATE"
    return "POOR"


def get_recommendation(category, points, temperature):
    weakest = min(points, key=points.get)

    if points[weakest] >= WEAK_POINTS:
        return ADVICE[category]

    if weakest == "temperature":
        reason = COLD if temperature < 12 else HOT
    elif weakest == "wind":
        reason = WINDY
    else:
        reason = UNSTABLE

    return f"{ADVICE[category]} {reason}"
