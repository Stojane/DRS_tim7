"""Ekstenzije se prave ovde, a vezuju za aplikaciju u create_app (isti obrazac kao config.py u vezbi 3)."""
import redis
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_marshmallow import Marshmallow
from flask_sock import Sock
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
ma = Marshmallow()
jwt = JWTManager()
sock = Sock()
cors = CORS()

# Redis klijent se pravi u init_redis(), kad znamo REDIS_URL iz konfiguracije
redis_client = None


def init_redis(app):
    global redis_client
    redis_client = redis.Redis.from_url(app.config["REDIS_URL"], decode_responses=True)
    app.extensions["redis"] = redis_client


def get_redis():
    """Koristiti ovu funkciju svuda gde treba Redis: from app.extensions import get_redis"""
    return redis_client
