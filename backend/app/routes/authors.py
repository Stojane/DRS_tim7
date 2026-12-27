"""Javni profil autora i najbolje ocenjeni autori."""
from io import BytesIO

from flask import Blueprint, jsonify, send_file

from ..extensions import db
from ..models import Catch, Location, Role, User
from ..utils.authors import get_top_authors, location_ratings
from ..utils.cache import TOP_AUTHORS_KEY, cached_ranking

bp = Blueprint("authors", __name__, url_prefix="/api/authors")


@bp.get("/top")
def top_authors():
    return jsonify(cached_ranking(TOP_AUTHORS_KEY, lambda: get_top_authors(5)))


@bp.get("/<int:author_id>")
def author_profile(author_id):
    author = db.session.execute(
        db.select(
            User.id, User.first_name, User.last_name, User.created_at,
            User.profile_image.is_not(None).label("has_profile_image"),
        ).where(User.id == author_id, User.role == Role.AUTHOR)
    ).mappings().one_or_none()
    if author is None:
        return jsonify(message="Autor nije pronađen."), 404

    ratings = location_ratings()
    query = (
        db.select(
            Location.id, Location.user_id, Location.name, Location.water_type,
            Location.target_fish, Location.season, Location.trip_duration_minutes,
            Location.difficulty, Location.image.is_not(None).label("has_image"),
            ratings.c.average_rating,
            db.func.coalesce(ratings.c.rating_count, 0).label("rating_count"),
        )
        .outerjoin(ratings, ratings.c.location_id == Location.id)
        .where(Location.user_id == author_id)
        .order_by(Location.created_at.desc(), Location.id.desc())
    )
    locations = db.session.execute(query).mappings().all()
    averages = [float(row["average_rating"]) for row in locations if row["rating_count"]]

    record = db.session.execute(
        db.select(
            Catch.id, Catch.location_id, Location.name.label("location_name"),
            Catch.species, Catch.weight_kg, Catch.length_cm, Catch.caught_on,
        )
        .join(Location, Location.id == Catch.location_id)
        .where(Location.user_id == author_id)
        .order_by(Catch.weight_kg.desc(), Catch.length_cm.desc(), Catch.id)
        .limit(1)
    ).mappings().one_or_none()

    return jsonify({
        **author,
        "created_at": author["created_at"].isoformat(),
        "location_count": len(locations),
        "average_rating": round(sum(averages) / len(averages), 2) if averages else None,
        "largest_catch": (
            {**record, "caught_on": record["caught_on"].isoformat()} if record else None
        ),
        "locations": [
            {
                **row,
                "average_rating": round(float(row["average_rating"]), 2) if row["rating_count"] else None,
            }
            for row in locations
        ],
    })


@bp.get("/<int:author_id>/image")
def author_image(author_id):
    image = db.session.execute(
        db.select(User.profile_image, User.profile_image_mimetype)
        .where(User.id == author_id, User.role == Role.AUTHOR, User.profile_image.is_not(None))
    ).one_or_none()
    if image is None:
        return jsonify(message="Slika autora nije pronađena."), 404

    response = send_file(BytesIO(image.profile_image), mimetype=image.profile_image_mimetype)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response
