from ..extensions import db


class Rating(db.Model):
    __tablename__ = "ratings"
    __table_args__ = (db.CheckConstraint("value BETWEEN 1 AND 5", name="rating_range"),)

    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), primary_key=True)
    value = db.Column(db.SmallInteger, nullable=False)
