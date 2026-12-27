from datetime import datetime

from werkzeug.security import check_password_hash, generate_password_hash

from sqlalchemy.orm import deferred

from ..extensions import db

# MEDIUMBLOB u MySQL-u (do 16 MB); slike cuvamo u bazi
MEDIUM_BLOB = db.LargeBinary(length=(2**24) - 1)


class Role:
    """Vrednosti uloga u bazi. U UI-ju ih prikazujemo na srpskom."""

    FISHERMAN = "FISHERMAN"  # ribolovac (citalac) - podrazumevana uloga
    AUTHOR = "AUTHOR"  # autor - moze da objavljuje lokacije
    ADMIN = "ADMIN"  # administrator

    ALL = (FISHERMAN, AUTHOR, ADMIN)


class Gender:
    MALE = "M"
    FEMALE = "F"
    OTHER = "OTHER"

    ALL = (MALE, FEMALE, OTHER)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(50), nullable=False)
    last_name = db.Column(db.String(50), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    birth_date = db.Column(db.Date, nullable=False)
    gender = db.Column(db.String(10), nullable=False)
    country = db.Column(db.String(60), nullable=False)
    street = db.Column(db.String(100), nullable=False)
    street_number = db.Column(db.String(10), nullable=False)

    role = db.Column(db.String(20), nullable=False, default=Role.FISHERMAN)

    # deferred: slika se čita iz baze tek kad zatreba, a ne pri svakom zahtevu
    profile_image = deferred(db.Column(MEDIUM_BLOB, nullable=True))
    profile_image_mimetype = db.Column(db.String(50), nullable=True)

    # "datum kada se pridruzio platformi" (treba za profil autora)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def to_dict(self):
        """Javni podaci o korisniku (bez lozinke i bez same slike)."""
        return {
            "id": self.id,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "email": self.email,
            "birth_date": self.birth_date.isoformat() if self.birth_date else None,
            "gender": self.gender,
            "country": self.country,
            "street": self.street,
            "street_number": self.street_number,
            "role": self.role,
            "has_profile_image": self.profile_image_mimetype is not None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<User {self.email}>"
