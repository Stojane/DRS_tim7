"""AUTENTIFIKACIJA - zaduzen: Feki

Rute (dogovor, vidi README):
    POST /api/auth/register   -> 201 {user}           (8 polja + lozinka, uloga je uvek FISHERMAN)
    POST /api/auth/login      -> 200 {access_token, user}
    POST /api/auth/logout     -> 200                  (token na crnu listu u Redis-u do isteka)
    GET  /api/auth/me         -> 200 {user}

Redis kljucevi (svi imaju TTL, pa se sami brisu):
    login_fail:<email>     brojac neuspelih prijava (TTL 15 min od prvog promasaja)
    login_block:<email>    postoji = nalog je blokiran (TTL 15 min)
    jwt_blacklist:<jti>    postoji = token je odjavljen (TTL = preostalo trajanje tokena)
"""
import math
import time

from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token, get_jwt, jwt_required
from sqlalchemy.exc import IntegrityError

from ..extensions import db, get_redis, jwt
from ..models import Role, User
from ..utils.auth import get_current_user, login_required
from ..utils.validation import clean_str, validate_password, validate_profile_fields

bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# Posle 3 neuspele prijave nalog se blokira na 15 minuta (specifikacija).
# 15 min je dovoljno da usporimo pogadjanje lozinke, a da pravi korisnik koji
# je pogresio ne ostane predugo zakljucan.
MAX_FAILED_LOGINS = 3
BLOCK_SECONDS = 15 * 60

FAIL_KEY = "login_fail:{email}"
BLOCK_KEY = "login_block:{email}"
BLACKLIST_KEY = "jwt_blacklist:{jti}"


def validation_error(errors):
    """400 odgovor: opsta poruka + greske po poljima (frontend ih prikazuje ispod polja)."""
    return jsonify({"message": "Podaci nisu ispravni.", "errors": errors}), 400


def blocked_response(seconds_left):
    minutes = max(1, (seconds_left + 59) // 60)
    return jsonify({
        "message": f"Previše neuspešnih pokušaja prijave. Pokušajte ponovo za {minutes} min.",
        "retry_after_seconds": seconds_left,
    }), 429


# ---------------------------------------------------------------- JWT: crna lista i greske

@jwt.token_in_blocklist_loader
def is_token_revoked(_jwt_header, jwt_payload):
    """Poziva se na svaki zasticeni zahtev: da li je token odjavljen?"""
    return get_redis().exists(BLACKLIST_KEY.format(jti=jwt_payload["jti"])) == 1


# Svi JWT problemi vracaju nas format {"message": ...} sa statusom 401
@jwt.unauthorized_loader
def missing_token(_reason):
    return jsonify({"message": "Morate biti prijavljeni."}), 401


@jwt.invalid_token_loader
def invalid_token(_reason):
    return jsonify({"message": "Token nije ispravan."}), 401


@jwt.expired_token_loader
def expired_token(_jwt_header, _jwt_payload):
    return jsonify({"message": "Sesija je istekla. Prijavite se ponovo."}), 401


@jwt.revoked_token_loader
def revoked_token(_jwt_header, _jwt_payload):
    return jsonify({"message": "Odjavljeni ste. Prijavite se ponovo."}), 401


# ---------------------------------------------------------------- Registracija

@bp.post("/register")
def register():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"message": "Zahtev mora sadržati JSON podatke."}), 400

    values, errors = validate_profile_fields(data)

    password = data.get("password")
    password_error = validate_password(password)
    if password_error:
        errors["password"] = password_error

    if errors:
        return validation_error(errors)

    if User.query.filter_by(email=values["email"]).first():
        return jsonify({"message": "Korisnik sa tim emailom već postoji.",
                        "errors": {"email": "Email je već zauzet."}}), 409

    # Uloga se NIKAD ne uzima iz zahteva: novi korisnik je uvek ribolovac
    user = User(role=Role.FISHERMAN, **values)
    user.set_password(password)
    db.session.add(user)
    try:
        db.session.commit()
    except IntegrityError:
        # dva zahteva sa istim emailom u istom trenutku: unique indeks u bazi je poslednja odbrana
        db.session.rollback()
        return jsonify({"message": "Korisnik sa tim emailom već postoji.",
                        "errors": {"email": "Email je već zauzet."}}), 409

    return jsonify(user.to_dict()), 201


# ---------------------------------------------------------------- Prijava

@bp.post("/login")
def login():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({"message": "Zahtev mora sadržati JSON podatke."}), 400

    email = clean_str(data, "email").lower()
    password = data.get("password")
    if not email or not isinstance(password, str) or not password:
        return validation_error({
            **({"email": "Email je obavezno polje."} if not email else {}),
            **({"password": "Lozinka je obavezno polje."} if not isinstance(password, str) or not password else {}),
        })

    redis = get_redis()
    block_key = BLOCK_KEY.format(email=email)
    fail_key = FAIL_KEY.format(email=email)

    # 1) Da li je nalog trenutno blokiran? (provera pre lozinke: tokom blokade ni tacna lozinka ne pomaze)
    #    PTTL vraca milisekunde: -2 = kljuc ne postoji, -1 = postoji bez isteka, inace preostalo vreme.
    #    Blokada vazi dok god kljuc postoji (TTL u sekundama bi pokazao 0 u poslednjoj sekundi).
    pttl = redis.pttl(block_key)
    if pttl != -2:
        return blocked_response(max(1, math.ceil(pttl / 1000)))

    # 2) Provera kredencijala. Ista poruka za pogresan email i pogresnu lozinku,
    #    da napadac ne moze da sazna koji emailovi postoje.
    user = User.query.filter_by(email=email).first()
    if user is None or not user.check_password(password):
        # Brojimo pokusaje po emailu (i za email koji ne postoji), kako specifikacija trazi
        pipe = redis.pipeline()
        pipe.incr(fail_key)
        pipe.ttl(fail_key)
        failed, fail_ttl = pipe.execute()
        if fail_ttl < 0:  # prvi promasaj: brojac traje 15 min
            redis.expire(fail_key, BLOCK_SECONDS)

        if failed >= MAX_FAILED_LOGINS:
            redis.setex(block_key, BLOCK_SECONDS, "1")
            redis.delete(fail_key)
            return blocked_response(BLOCK_SECONDS)

        return jsonify({"message": "Pogrešan email ili lozinka."}), 401

    # 3) Uspeh: obrisi brojac i izdaj token
    redis.delete(fail_key)
    token = create_access_token(identity=str(user.id))
    return jsonify({"access_token": token, "user": user.to_dict()}), 200


# ---------------------------------------------------------------- Odjava

@bp.post("/logout")
@jwt_required()
def logout():
    """Token ide na crnu listu do svog isteka (posle toga ga ionako niko ne prihvata)."""
    payload = get_jwt()
    # zaokruzivanje navise: crna lista ne sme da istekne ni delic sekunde pre samog tokena
    seconds_left = math.ceil(payload["exp"] - time.time())
    if seconds_left > 0:
        get_redis().setex(BLACKLIST_KEY.format(jti=payload["jti"]), seconds_left, "1")
    return jsonify({"message": "Uspešno ste se odjavili."}), 200


@bp.get("/me")
@login_required
def me():
    return jsonify(get_current_user().to_dict())
