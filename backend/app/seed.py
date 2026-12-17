"""Komande za bazu i test podatke.

    flask init-db    -> pravi tabele koje ne postoje (db.create_all, kao u vezbi 3)
    flask reset-db   -> BRISE sve tabele i pravi ih ponovo (koristiti kad se promeni model)
    flask seed       -> dodaje zajednicke test naloge (ako ne postoje)

Test nalozi (svi imaju lozinku TEST_PASSWORD ispod):
    admin@drs.test     ADMIN
    ribolovac@drs.test FISHERMAN
    autor1@drs.test    AUTHOR
    autor2@drs.test    AUTHOR     (drugi autor - za proveru da ne moze da menja tudju lokaciju)
    DEMO_EMAIL iz .env FISHERMAN  (opciono, stvarna adresa za proveru slanja mejlova)
"""
import os
from datetime import date

import click

from .extensions import db
from .models import Gender, Role, User

TEST_PASSWORD = "Test1234!"

TEST_USERS = [
    ("admin@drs.test", "Admin", "Adminović", Gender.MALE, Role.ADMIN),
    ("ribolovac@drs.test", "Pera", "Perić", Gender.MALE, Role.FISHERMAN),
    ("autor1@drs.test", "Marko", "Marković", Gender.MALE, Role.AUTHOR),
    ("autor2@drs.test", "Jovana", "Jovanović", Gender.FEMALE, Role.AUTHOR),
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
            users.append((demo_email, "Demo", "Ribolovac", Gender.MALE, Role.FISHERMAN))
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
