"""Upiti za statistiku autora koju dele profil, rang-lista i izveštaj."""
from ..extensions import db
from ..models import Location, Rating, Role, User


def location_ratings():
    return (
        db.select(
            Rating.location_id,
            db.func.avg(Rating.value).label("average_rating"),
            db.func.count().label("rating_count"),
        )
        .group_by(Rating.location_id)
        .subquery()
    )


def get_top_authors(limit):
    """Rangira po proseku ocenjenih lokacija, uz jednaku težinu svake lokacije."""
    ratings = location_ratings()
    average = db.func.avg(ratings.c.average_rating)
    rated_locations = db.func.count()
    query = (
        db.select(
            User.id, User.first_name, User.last_name,
            User.profile_image.is_not(None).label("has_profile_image"),
            average.label("average_rating"), rated_locations.label("rated_locations"),
        )
        .join(Location, Location.user_id == User.id)
        .join(ratings, ratings.c.location_id == Location.id)
        .where(User.role == Role.AUTHOR)
        .group_by(User.id)
        .order_by(average.desc(), rated_locations.desc(), User.id)
        .limit(limit)
    )
    return [
        {**row, "average_rating": round(float(row["average_rating"]), 2)}
        for row in db.session.execute(query).mappings()
    ]
