from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import Location, Role
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.validation import validate_location_fields

bp = Blueprint("locations", __name__, url_prefix="/api/locations")


@bp.get("")
@login_required
def list_locations():
    locations = Location.query.order_by(
        Location.created_at.desc()
    ).all()

    return jsonify([location.to_dict() for location in locations])


@bp.get("/<int:location_id>")
@login_required
def get_location(location_id):
    location = db.session.get(Location, location_id)

    if location is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    result = location.to_dict()
    result["author"] = {
        "id": location.author.id,
        "first_name": location.author.first_name,
        "last_name": location.author.last_name,
    }

    return jsonify(result)


@bp.post("")
@role_required(Role.AUTHOR)
def create_location():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify(message="Zahtev mora sadržati JSON podatke."), 400

    values, errors = validate_location_fields(data)

    if errors:
        return jsonify(message="Podaci nisu ispravni.", errors=errors), 400

    location = Location(
        user_id=get_current_user().id,
        **values,
    )

    db.session.add(location)
    db.session.commit()

    return jsonify(location.to_dict()), 201


@bp.put("/<int:location_id>")
@role_required(Role.AUTHOR)
def update_location(location_id):
    location = db.session.get(Location, location_id)

    if location is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    if location.user_id != get_current_user().id:
        return jsonify(message="Možete izmeniti samo svoju lokaciju."), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify(message="Zahtev mora sadržati JSON podatke."), 400

    values, errors = validate_location_fields(data)

    if errors:
        return jsonify(message="Podaci nisu ispravni.", errors=errors), 400

    for field, value in values.items():
        setattr(location, field, value)

    db.session.commit()

    return jsonify(location.to_dict())


@bp.delete("/<int:location_id>")
@role_required(Role.AUTHOR)
def delete_location(location_id):
    location = db.session.get(Location, location_id)

    if location is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    if location.user_id != get_current_user().id:
        return jsonify(message="Možete obrisati samo svoju lokaciju."), 403

    db.session.delete(location)
    db.session.commit()

    return jsonify(message="Lokacija je obrisana.")