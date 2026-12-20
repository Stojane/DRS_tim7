"""Validacija ulaznih podataka (backend). Isti utility koriste svi koji primaju podatke od korisnika.

Svaka validate_* funkcija vraca (ociscene_vrednosti, errors), gde je errors recnik {polje: poruka}.
Prazan errors znaci da je sve u redu. Frontend radi istu proveru u formi, ali server MORA
da proveri opet (specifikacija), jer se zahtev moze poslati i mimo forme (Postman).
"""
import re
from datetime import date, datetime

from ..models import Difficulty, Gender

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def clean_str(data, key):
    """Vraca string bez razmaka sa ivica ili '' ako polje nedostaje / nije string."""
    value = data.get(key)
    return value.strip() if isinstance(value, str) else ""


def validate_password(password):
    """Vraca poruku greske ili None."""
    if not isinstance(password, str) or len(password) < 8:
        return "Lozinka mora imati najmanje 8 karaktera."
    if len(password) > 128:
        return "Lozinka može imati najviše 128 karaktera."
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return "Lozinka mora sadržati bar jedno slovo i bar jednu cifru."
    return None


def validate_profile_fields(data):
    """Validira 8 podataka profila (isto za registraciju i za izmenu profila).

    Vraca (values, errors). values sadrzi ociscene vrednosti spremne za User model
    (birth_date je vec date objekat).
    """
    errors = {}
    values = {}

    for key, label, max_len in (
        ("first_name", "Ime", 50),
        ("last_name", "Prezime", 50),
        ("country", "Država", 60),
        ("street", "Ulica", 100),
        ("street_number", "Broj", 10),
    ):
        v = clean_str(data, key)
        if not v:
            errors[key] = f"{label} je obavezno polje."
        elif len(v) > max_len:
            errors[key] = f"{label} može imati najviše {max_len} karaktera."
        values[key] = v

    email = clean_str(data, "email").lower()
    if not email:
        errors["email"] = "Email je obavezno polje."
    elif len(email) > 120 or not EMAIL_RE.match(email):
        errors["email"] = "Email nije u ispravnom formatu."
    values["email"] = email

    raw_date = clean_str(data, "birth_date")
    if not raw_date:
        errors["birth_date"] = "Datum rođenja je obavezno polje."
    else:
        try:
            birth = datetime.strptime(raw_date, "%Y-%m-%d").date()
            if birth >= date.today():
                errors["birth_date"] = "Datum rođenja mora biti u prošlosti."
            elif birth.year < 1900:
                errors["birth_date"] = "Datum rođenja nije ispravan."
            else:
                values["birth_date"] = birth
        except ValueError:
            errors["birth_date"] = "Datum rođenja mora biti u formatu GGGG-MM-DD."

    gender = clean_str(data, "gender")
    if gender not in Gender.ALL:
        errors["gender"] = "Pol mora biti jedna od vrednosti: M, F, OTHER."
    values["gender"] = gender

    return values, errors

def validate_location_fields(data):
    """Validira podatke ribolovne lokacije."""
    errors = {}
    values = {}

    for key, label, max_len in (
        ("name", "Naziv lokacije", 150),
        ("water_type", "Tip vode", 50),
        ("season", "Sezona", 100),
        ("time_of_day", "Doba dana", 100),
        ("equipment_bait", "Oprema i mamci", 10000),
        ("technique", "Tehnika ribolova", 10000),
    ):
        value = clean_str(data, key)

        if not value:
            errors[key] = f"{label} je obavezno polje."
        elif len(value) > max_len:
            errors[key] = f"{label} može imati najviše {max_len} karaktera."
        else:
            values[key] = value

    for key, label, minimum, maximum in (
        ("latitude", "Geografska širina", -90, 90),
        ("longitude", "Geografska dužina", -180, 180),
    ):
        value = data.get(key)

        if type(value) not in (int, float) or not minimum <= value <= maximum:
            errors[key] = f"{label} mora biti broj između {minimum} i {maximum}."
        else:
            values[key] = float(value)

    fish = data.get("target_fish")

    if (
        not isinstance(fish, list)
        or not fish
        or len(fish) > 50
        or any(
            not isinstance(item, str)
            or not item.strip()
            or len(item.strip()) > 100
            for item in fish
        )
    ):
        errors["target_fish"] = "Unesite ispravne ciljne vrste riba."
    else:
        values["target_fish"] = [item.strip() for item in fish]

    for key, label in (
        ("trip_duration_minutes", "Trajanje izleta"),
        ("recommended_anglers", "Broj ribolovaca"),
    ):
        value = data.get(key)

        if type(value) is not int or not 1 <= value <= 2147483647:
            errors[key] = f"{label} mora biti pozitivan ceo broj."
        else:
            values[key] = value

    difficulty = clean_str(data, "difficulty")

    if difficulty not in Difficulty.ALL:
        errors["difficulty"] = "Izaberite ispravnu težinu ribolova."
    else:
        values["difficulty"] = difficulty

    for key in (
        "night_fishing",
        "free",
        "child_friendly",
        "permit_required",
    ):
        value = data.get(key, False)

        if not isinstance(value, bool):
            errors[key] = "Oznaka mora biti logička vrednost."
        else:
            values[key] = value

    return values, errors