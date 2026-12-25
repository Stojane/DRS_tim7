def register_blueprints(app):
    from .auth import bp as auth_bp
    from .author_requests import bp as author_requests_bp
    from .authors import bp as authors_bp
    from .catches import bp as catches_bp
    from .comments import bp as comments_bp
    from .feedback import bp as feedback_bp
    from .follows import bp as follows_bp
    from .health import bp as health_bp
    from .locations import bp as locations_bp
    from .reports import bp as reports_bp
    from .users import bp as users_bp
    from .weather import bp as weather_bp

    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(users_bp)
    app.register_blueprint(feedback_bp)
    app.register_blueprint(author_requests_bp)
    app.register_blueprint(locations_bp)
    app.register_blueprint(comments_bp)
    app.register_blueprint(catches_bp)
    app.register_blueprint(follows_bp)
    app.register_blueprint(weather_bp)
    app.register_blueprint(authors_bp)
    app.register_blueprint(reports_bp)

    # WebSocket rute (flask-sock)
    from . import ws
    app.register_blueprint(ws.bp)
