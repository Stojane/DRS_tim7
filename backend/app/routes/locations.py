from io import BytesIO

from flask import Blueprint, jsonify, request, send_file
from ..utils.images import MAX_IMAGE_SIZE, image_type

from ..extensions import db
from ..models import Location, Role
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.validation import validate_location_fields
from .feedback import favorite_summary, rating_summary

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
    user_id = get_current_user().id
    result.update(rating_summary(location_id, user_id))
    result.update(favorite_summary(location_id, user_id))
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
@bp.put("/<int:location_id>/image")
@role_required(Role.AUTHOR)
def upload_location_image(location_id):
    location = db.session.get(Location, location_id)

    if location is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    if location.user_id != get_current_user().id:
        return jsonify(message="Možete menjati samo sliku svoje lokacije."), 403

    request.max_content_length = MAX_IMAGE_SIZE + 64 * 1024
    upload = request.files.get("image")

    if not upload or not upload.filename:
        return jsonify(message="Izaberite sliku lokacije."), 400

    content = upload.read(MAX_IMAGE_SIZE + 1)

    if len(content) > MAX_IMAGE_SIZE:
        return jsonify(message="Slika može imati najviše 5 MB."), 413

    mimetype = image_type(content)

    if not mimetype or upload.mimetype != mimetype:
        return jsonify(message="Pošaljite ispravnu JPG ili PNG sliku."), 400

    location.image = content
    location.image_mimetype = mimetype
    db.session.commit()

    return jsonify(location.to_dict())


@bp.get("/<int:location_id>/image")
def get_location_image(location_id):
    location = db.session.get(Location, location_id)

    if location is None or not location.image:
        return jsonify(message="Slika lokacije nije pronađena."), 404

    response = send_file(
        BytesIO(location.image),
        mimetype=location.image_mimetype,
    )

    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"

    return response