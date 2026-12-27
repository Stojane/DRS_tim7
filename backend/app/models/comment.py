from datetime import datetime

from sqlalchemy.orm import deferred

from ..extensions import db
from .user import MEDIUM_BLOB


class Comment(db.Model):
    __tablename__ = "comments"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), nullable=False, index=True)

    title = db.Column(db.String(150), nullable=False)
    text = db.Column(db.Text, nullable=False)

    # deferred: slika se čita iz baze tek kad zatreba, pa je lista brza
    image = deferred(db.Column(MEDIUM_BLOB, nullable=True))
    image_mimetype = db.Column(db.String(50), nullable=True)

    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    user = db.relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "location_id": self.location_id,
            "title": self.title,
            "text": self.text,
            "has_image": self.image_mimetype is not None,
            "created_at": self.created_at.isoformat(),
            "user": {
                "first_name": self.user.first_name,
                "last_name": self.user.last_name,
            },
        }