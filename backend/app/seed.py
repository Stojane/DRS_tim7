"""Komande za bazu i test podatke.

    flask init-db    -> pravi tabele koje ne postoje
    flask reset-db   -> brise sve tabele i pravi ih ponovo
    flask seed       -> dodaje test naloge i lokacije
"""
import os
from datetime import date
from pathlib import Path

import click

from .extensions import db
from .models import Comment, Difficulty, Favorite, Gender, Location, Rating, Role, User
from .utils.cache import invalidate_rankings

TEST_PASSWORD = "Test1234!"

TEST_USERS = [
    ("admin@drs.test", "Admin", "Adminović", Gender.MALE, Role.ADMIN),
    ("ribolovac@drs.test", "Pera", "Perić", Gender.MALE, Role.FISHERMAN),
    ("autor1@drs.test", "Marko", "Marković", Gender.MALE, Role.AUTHOR),
    ("autor2@drs.test", "Jovana", "Jovanović", Gender.FEMALE, Role.AUTHOR),
    ("autor3@drs.test", "Milica", "Đorđević", Gender.FEMALE, Role.AUTHOR),
    ("autor4@drs.test", "Miloš", "Šušić", Gender.MALE, Role.AUTHOR),
    ("autor5@drs.test", "Čedomir", "Živković", Gender.MALE, Role.AUTHOR),
    ("autor6@drs.test", "Jelena", "Ćirić", Gender.FEMALE, Role.AUTHOR),
]

# Izvori i licence fotografija: seed_images/IZVORI.md
IMAGES = Path(__file__).parent / "seed_images"

TEST_LOCATIONS = [
    ("autor1@drs.test", "Dunav kod Sremskih Karlovaca", 45.206, 19.942,
     "Reka", ["Šaran", "Som"], Difficulty.BEGINNER, "dunav_karlovci.jpg"),

    ("autor1@drs.test", "Vlasinsko jezero", 42.708, 22.330,
     "Jezero", ["Šaran", "Grgeč"], Difficulty.INTERMEDIATE, "vlasinsko_jezero.jpg"),

    ("autor2@drs.test", "Dunav kod Smedereva", 44.673, 20.940,
     "Reka", ["Smuđ", "Štuka"], Difficulty.ADVANCED, "dunav_smederevo.jpg"),

    ("autor2@drs.test", "Uvac", 43.420, 19.930,
     "Reka", ["Pastrmka", "Klen"], Difficulty.INTERMEDIATE, "uvac.jpg"),

    ("autor3@drs.test", "Palićko jezero", 46.096, 19.753,
     "Jezero", ["Šaran", "Karaš"], Difficulty.BEGINNER, "palicko_jezero.jpg"),

    ("autor4@drs.test", "Zlatarsko jezero", 43.507, 19.824,
     "Jezero", ["Smuđ", "Klen"], Difficulty.INTERMEDIATE, "zlatarsko_jezero.jpg"),

    ("autor5@drs.test", "Jezero Perućac", 43.953, 19.402,
     "Jezero", ["Som", "Šaran"], Difficulty.ADVANCED, "jezero_perucac.jpg"),

    ("autor6@drs.test", "Savsko jezero na Adi Ciganliji", 44.781, 20.403,
     "Jezero", ["Šaran", "Deverika"], Difficulty.BEGINNER, "ada_ciganlija.jpg"),
]


def register_commands(app):
    @app.cli.command("init-db")
    def init_db():
        db.create_all()
        click.echo("Tabele su napravljene.")

    @app.cli.command("reset-db")
    @click.confirmation_option(prompt="Ovo brise SVE podatke iz baze. Nastaviti?")
    def reset_db():
        db.drop_all()
        db.create_all()
        click.echo("Baza je resetovana.")

    @app.cli.command("seed")
    def seed():
        db.create_all()
        created = 0
        users = list(TEST_USERS)

        demo_email = os.getenv("DEMO_EMAIL", "").strip()
        if demo_email:
            users.append(
                (demo_email, "Demo", "Ribolovac", Gender.MALE, Role.FISHERMAN)
            )

        for email, first, last, gender, role in users:
            if User.query.filter_by(email=email).first():
                continue

            u = User(
                first_name=first,
                last_name=last,
                email=email,
                birth_date=date(1995, 5, 15),
                gender=gender,
                country="Srbija",
                street="Bulevar oslobođenja",
                street_number="10",
                role=role,
            )
            u.set_password(TEST_PASSWORD)
            db.session.add(u)
            created += 1

        db.session.commit()
        click.echo(f"Dodato test korisnika: {created}")

        created_locations = 0

        for email, name, lat, lon, water, fish, difficulty, photo in TEST_LOCATIONS:
            author = User.query.filter_by(
                email=email, role=Role.AUTHOR
            ).first()

            if author is None:
                continue

            image = (IMAGES / photo).read_bytes()
            existing = Location.query.filter_by(
                user_id=author.id, name=name
            ).first()

            if existing:
                # Ranije dodate test lokacije nisu imale sliku.
                if existing.image is None:
                    existing.image = image
                    existing.image_mimetype = "image/jpeg"
                continue

            location = Location(
                user_id=author.id,
                name=name,
                latitude=lat,
                longitude=lon,
                water_type=water,
                target_fish=fish,
                season="Proleće i leto",
                time_of_day="Jutro",
                trip_duration_minutes=180,
                difficulty=difficulty,
                recommended_anglers=2,
                equipment_bait="Štap, najlon i mamci",
                technique="Ribolov sa obale",
                image=image,
                image_mimetype="image/jpeg",
                night_fishing=False,
                free=False,
                child_friendly=True,
                permit_required=True,
            )

            db.session.add(location)
            created_locations += 1

        db.session.commit()
        click.echo(f"Dodato test lokacija: {created_locations}")

        # Primeri ocena i omiljenih. Ponovljeni seed ne menja već unete ocene.
        for email, owner, name, value in [
            ("ribolovac@drs.test", "autor1@drs.test", "Dunav kod Sremskih Karlovaca", 4),
            ("autor2@drs.test", "autor1@drs.test", "Dunav kod Sremskih Karlovaca", 5),
            ("ribolovac@drs.test", "autor2@drs.test", "Dunav kod Smedereva", 3),
            ("ribolovac@drs.test", "autor3@drs.test", "Palićko jezero", 5),
            ("autor1@drs.test", "autor3@drs.test", "Palićko jezero", 5),
            ("ribolovac@drs.test", "autor4@drs.test", "Zlatarsko jezero", 4),
            ("autor2@drs.test", "autor4@drs.test", "Zlatarsko jezero", 5),
            ("autor2@drs.test", "autor5@drs.test", "Jezero Perućac", 4),
            ("autor3@drs.test", "autor5@drs.test", "Jezero Perućac", 4),
            ("autor4@drs.test", "autor6@drs.test", "Savsko jezero na Adi Ciganliji", 4),
            ("autor5@drs.test", "autor6@drs.test", "Savsko jezero na Adi Ciganliji", 3),
        ]:
            user = User.query.filter_by(email=email).first()
            location = Location.query.join(Location.author).filter(
                User.email == owner, Location.name == name
            ).first()
            if not user or not location or location.user_id == user.id:
                continue
            key = (user.id, location.id)
            if not db.session.get(Rating, key):
                db.session.add(Rating(user_id=user.id, location_id=location.id, value=value))
            if not db.session.get(Favorite, key):
                db.session.add(Favorite(user_id=user.id, location_id=location.id))
        db.session.commit()
        invalidate_rankings()

        # Primeri komentara.
        location = Location.query.join(Location.author).filter(
            User.email == "autor1@drs.test",
            Location.name == "Dunav kod Sremskih Karlovaca",
        ).first()

        if location:
            for email, title, text in [
                ("ribolovac@drs.test", "Dobra lokacija", "Odlično mesto za ribolov."),
                ("autor2@drs.test", "Preporuka", "Najbolje je doći rano ujutru."),
            ]:
                commenter = User.query.filter_by(email=email).first()

                if commenter and not Comment.query.filter_by(
                    user_id=commenter.id,
                    location_id=location.id,
                    title=title,
                ).first():
                    db.session.add(Comment(
                        user_id=commenter.id,
                        location_id=location.id,
                        title=title,
                        text=text,
                    ))

        db.session.commit()
