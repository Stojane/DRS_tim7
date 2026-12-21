"""Komande za bazu i test podatke.

    flask init-db    -> pravi tabele koje ne postoje
    flask reset-db   -> brise sve tabele i pravi ih ponovo
    flask seed       -> dodaje test naloge i lokacije
"""
import os
from datetime import date

import click

from .extensions import db
from .models import AuthorRequest, AuthorRequestStatus, Comment
from .models import Difficulty, Favorite, Gender, Location, Rating, Role, User

TEST_PASSWORD = "Test1234!"

TEST_USERS = [
    ("zahtev@drs.test", "Test", "Ribolovac", Gender.MALE, Role.FISHERMAN),
    ("admin@drs.test", "Admin", "Adminović", Gender.MALE, Role.ADMIN),
    ("ribolovac@drs.test", "Pera", "Perić", Gender.MALE, Role.FISHERMAN),
    ("autor1@drs.test", "Marko", "Marković", Gender.MALE, Role.AUTHOR),
    ("autor2@drs.test", "Jovana", "Jovanović", Gender.FEMALE, Role.AUTHOR),
]

TEST_LOCATIONS = [
    ("autor1@drs.test", "Test - Dunav", 45.25, 19.85,
     "Reka", ["Šaran", "Som"], Difficulty.BEGINNER),

    ("autor1@drs.test", "Test - Fruškogorsko jezero", 45.15, 19.75,
     "Jezero", ["Šaran", "Karaš"], Difficulty.INTERMEDIATE),

    ("autor2@drs.test", "Test - Kanal", 45.30, 19.85,
     "Kanal", ["Smuđ", "Štuka"], Difficulty.ADVANCED),

    ("autor2@drs.test", "Test - Tisa", 45.60, 20.10,
     "Reka", ["Som", "Šaran"], Difficulty.INTERMEDIATE),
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

        for email, name, lat, lon, water, fish, difficulty in TEST_LOCATIONS:
            author = User.query.filter_by(
                email=email, role=Role.AUTHOR
            ).first()

            if author is None:
                continue

            if Location.query.filter_by(
                user_id=author.id, name=name
            ).first():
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
                night_fishing=False,
                free=False,
                child_friendly=True,
                permit_required=True,
            )

            db.session.add(location)
            created_locations += 1

        db.session.commit()
        click.echo(f"Dodato test lokacija: {created_locations}")

        # Primeri za KT1. Ponovljeni seed ne menja već unete ocene.
        for email, owner, name, value in [
            ("ribolovac@drs.test", "autor1@drs.test", "Test - Dunav", 4),
            ("autor2@drs.test", "autor1@drs.test", "Test - Dunav", 5),
            ("ribolovac@drs.test", "autor2@drs.test", "Test - Kanal", 3),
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

        # Testni zahtev za autora.
        candidate = User.query.filter_by(email="zahtev@drs.test").first()

        if candidate and candidate.role == Role.FISHERMAN:
            if not AuthorRequest.query.filter_by(user_id=candidate.id).first():
                db.session.add(AuthorRequest(
                    user_id=candidate.id,
                    status=AuthorRequestStatus.PENDING,
                ))

        # Primeri komentara za KT1.
        location = Location.query.join(Location.author).filter(
            User.email == "autor1@drs.test",
            Location.name == "Test - Dunav",
        ).first()

        if location:
            for email, title, text in [
                ("ribolovac@drs.test", "Dobra lokacija", "Odlicno mesto za ribolov."),
                ("autor2@drs.test", "Preporuka", "Najbolje je doci rano ujutru."),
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
