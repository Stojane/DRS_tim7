from datetime import datetime

from sqlalchemy.orm import deferred

from ..extensions import db
from .user import MEDIUM_BLOB


class Difficulty:
    BEGINNER = "BEGINNER"
    INTERMEDIATE = "INTERMEDIATE"
    ADVANCED = "ADVANCED"

    ALL = (BEGINNER, INTERMEDIATE, ADVANCED)


class Location(db.Model):
    __tablename__ = "locations"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    name = db.Column(db.String(150), nullable=False)
    latitude = db.Column(db.Float, nullable=False)
    longitude = db.Column(db.Float, nullable=False)
    water_type = db.Column(db.String(50), nullable=False)
    target_fish = db.Column(db.JSON, nullable=False)
    season = db.Column(db.String(100), nullable=False)
    time_of_day = db.Column(db.String(100), nullable=False)
    trip_duration_minutes = db.Column(db.Integer, nullable=False)
    difficulty = db.Column(db.String(20), nullable=False)
    recommended_anglers = db.Column(db.Integer, nullable=False)
    equipment_bait = db.Column(db.Text, nullable=False)
    technique = db.Column(db.Text, nullable=False)

    # deferred: slika se čita iz baze tek kad zatreba, pa je lista brza
    image = deferred(db.Column(MEDIUM_BLOB, nullable=True))
    image_mimetype = db.Column(db.String(50), nullable=True)

    night_fishing = db.Column(db.Boolean, default=False, nullable=False)
    free = db.Column(db.Boolean, default=False, nullable=False)
    child_friendly = db.Column(db.Boolean, default=False, nullable=False)
    permit_required = db.Column(db.Boolean, default=False, nullable=False)

    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    author = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "water_type": self.water_type,
            "target_fish": self.target_fish,
            "season": self.season,
            "time_of_day": self.time_of_day,
            "trip_duration_minutes": self.trip_duration_minutes,
            "difficulty": self.difficulty,
            "recommended_anglers": self.recommended_anglers,
            "equipment_bait": self.equipment_bait,
            "technique": self.technique,
            "has_image": self.image_mimetype is not None,
            "night_fishing": self.night_fishing,
            "free": self.free,
            "child_friendly": self.child_friendly,
            "permit_required": self.permit_required,
            "created_at": self.created_at.isoformat(),
        }

    def __repr__(self):
        return f"<Location {self.name}>"