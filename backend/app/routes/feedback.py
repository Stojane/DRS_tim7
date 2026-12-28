"""Ocene i omiljene lokacije prijavljenog korisnika."""
from flask import Blueprint, jsonify, request
from sqlalchemy.dialects.mysql import insert

from ..extensions import db
from ..models import Favorite, Location, Rating, User
from ..utils.auth import get_current_user, login_required
from ..utils.cache import invalidate_rankings

bp = Blueprint("feedback", __name__, url_prefix="/api")


def rating_summary(location_id, user_id):
    average, count = db.session.execute(
        db.select(db.func.avg(Rating.value), db.func.count())
        .where(Rating.location_id == location_id)
    ).one()
    mine = db.session.get(Rating, (user_id, location_id))
    return {
        "average_rating": round(float(average), 2) if count else None,
        "rating_count": count,
        "my_rating": mine.value if mine else None,
    }


def all_ratings():
    """Prosek i broj ocena po lokaciji, jednim upitom za celu listu."""
    rows = db.session.execute(
        db.select(Rating.location_id, db.func.avg(Rating.value), db.func.count())
        .group_by(Rating.location_id)
    )
    return {
        location_id: {"average_rating": round(float(average), 2), "rating_count": count}
        for location_id, average, count in rows
    }


def favorite_summary(location_id, user_id):
    return {
        "favorite_count": Favorite.query.filter_by(location_id=location_id).count(),
        "is_favorite": db.session.get(Favorite, (user_id, location_id)) is not None,
    }


@bp.post("/locations/<int:location_id>/rating")
@login_required
def rate_location(location_id):
    user_id = get_current_user().id
    owner_id = db.session.scalar(db.select(Location.user_id).where(Location.id == location_id))
    if owner_id is None:
        return jsonify(message="Lokacija nije pronađena."), 404
    if owner_id == user_id:
        return jsonify(message="Ne možete oceniti svoju lokaciju."), 403

    data = request.get_json(silent=True)
    value = data.get("value") if isinstance(data, dict) else None
    # bool je podklasa int u Python-u, ali true nije ocena 1.
    if type(value) is not int or not 1 <= value <= 5:
        message = "Ocena mora biti ceo broj od 1 do 5."
        return jsonify(message=message, errors={"value": message}), 400

    # Složeni ključ sprečava duplikate i pri dva istovremena zahteva.
    statement = insert(Rating).values(user_id=user_id, location_id=location_id, value=value)
    db.session.execute(statement.on_duplicate_key_update(value=value))
    db.session.commit()
    invalidate_rankings()
    return jsonify(rating_summary(location_id, user_id))


@bp.route("/locations/<int:location_id>/favorite", methods=["POST", "DELETE"])
@login_required
def change_favorite(location_id):
    user_id = get_current_user().id
    if db.session.scalar(db.select(Location.id).where(Location.id == location_id)) is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    if request.method == "POST":
        statement = insert(Favorite).values(user_id=user_id, location_id=location_id)
        db.session.execute(statement.on_duplicate_key_update(user_id=user_id))
    else:
        Favorite.query.filter_by(user_id=user_id, location_id=location_id).delete()
    db.session.commit()
    invalidate_rankings()
    return jsonify(favorite_summary(location_id, user_id))


@bp.get("/users/me/favorites")
@login_required
def my_favorites():
    # Karticama treba samo informacija da slika postoji, bez čitanja BLOB-a.
    query = (
        db.select(
            Location.id, Location.name, Location.water_type, Location.difficulty,
            Location.image.is_not(None).label("has_image"),
            User.id.label("author_id"), User.first_name, User.last_name,
            User.profile_image_mimetype.is_not(None).label("has_profile_image"),
        )
        .join(Favorite, Favorite.location_id == Location.id)
        .join(User, User.id == Location.user_id)
        .where(Favorite.user_id == get_current_user().id)
        .order_by(Location.name, Location.id)
    )
    return jsonify([
        {
            "id": row.id, "name": row.name, "water_type": row.water_type,
            "difficulty": row.difficulty, "has_image": row.has_image,
            "author": {
                "id": row.author_id, "first_name": row.first_name, "last_name": row.last_name,
                "has_profile_image": row.has_profile_image,
            },
        }
        for row in db.session.execute(query)
    ])
