from flask import Flask, jsonify

from .config import Config
from .extensions import cors, db, init_redis, jwt, ma, sock


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    app.json.ensure_ascii = False  # da se š, đ, č... vide normalno u JSON-u

    db.init_app(app)
    ma.init_app(app)
    jwt.init_app(app)
    sock.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CLIENT_URL"]}})
    init_redis(app)

    # Modeli moraju biti importovani pre db.create_all()
    from . import models  # noqa: F401
    from .routes import register_blueprints

    register_blueprints(app)

    from .seed import register_commands

    register_commands(app)

    register_error_handlers(app)
    return app


def register_error_handlers(app):
    @app.errorhandler(404)
    def not_found(_e):
        return jsonify({"message": "Resurs nije pronađen."}), 404

    @app.errorhandler(405)
    def method_not_allowed(_e):
        return jsonify({"message": "Metoda nije dozvoljena."}), 405

    @app.errorhandler(413)
    def too_large(_e):
        return jsonify({"message": "Fajl je prevelik (maksimalno 5 MB)."}), 413
