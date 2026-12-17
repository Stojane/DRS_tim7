"""Validacija ulaznih podataka (backend). Isti utility koriste svi koji primaju podatke od korisnika.

Svaka validate_* funkcija vraca (ociscene_vrednosti, errors), gde je errors recnik {polje: poruka}.
Prazan errors znaci da je sve u redu. Frontend radi istu proveru u formi, ali server MORA
da proveri opet (specifikacija), jer se zahtev moze poslati i mimo forme (Postman).
"""
import re
from datetime import date, datetime

from ..models import Gender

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
