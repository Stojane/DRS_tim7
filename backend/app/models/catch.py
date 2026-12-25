from datetime import datetime

from sqlalchemy.orm import deferred

from ..extensions import db
from .user import MEDIUM_BLOB


class Catch(db.Model):
    """Ulov zabeležen na lokaciji."""

    __tablename__ = "catches"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True)

    species = db.Column(db.String(100), nullable=False)
    # asdecimal=False: u Python-u se dobija običan float, spreman za JSON
    weight_kg = db.Column(db.Numeric(6, 3, asdecimal=False), nullable=False)
    length_cm = db.Column(db.Numeric(5, 1, asdecimal=False), nullable=False)
    caught_on = db.Column(db.Date, nullable=False)

    # deferred: slika se čita iz baze tek kad zatreba, pa je lista ulova brza
    image = deferred(db.Column(MEDIUM_BLOB, nullable=True))
    image_mimetype = db.Column(db.String(50), nullable=True)

    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    user = db.relationship("User")
    location = db.relationship("Location")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user": {
                "first_name": self.user.first_name,
                "last_name": self.user.last_name,
            },
            "location_id": self.location_id,
            "location_name": self.location.name,
            "species": self.species,
            "weight_kg": self.weight_kg,
            "length_cm": self.length_cm,
            "caught_on": self.caught_on.isoformat(),
            "has_image": self.image_mimetype is not None,
            "created_at": self.created_at.isoformat(),
        }
