from ..extensions import db


class Follow(db.Model):
    """Korisnik prati lokaciju i dobija obaveštenje o novom ulovu na njoj."""

    __tablename__ = "follows"

    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    location_id = db.Column(db.Integer, db.ForeignKey("locations.id", ondelete="CASCADE"), primary_key=True)
