import json
from io import BytesIO

from flask import Blueprint, jsonify, request, send_file
from sqlalchemy.orm import joinedload

from ..utils.images import MAX_IMAGE_SIZE, image_type

from ..extensions import db
from ..models import Location, Role, User
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.validation import validate_location_fields
from .feedback import all_ratings, favorite_summary, rating_summary

bp = Blueprint("locations", __name__, url_prefix="/api/locations")

# Prostor za tekstualna polja i multipart zaglavlja pored same slike.
MAX_REQUEST_SIZE = MAX_IMAGE_SIZE + 256 * 1024


def author_summary(author):
    return {
        "id": author.id, "first_name": author.first_name, "last_name": author.last_name,
        "has_profile_image": author.profile_image_mimetype is not None,
    }


def read_image():
    """Vraća (vrednosti, poruka, status) za sliku iz polja "image"."""
    upload = request.files.get("image")

    if not upload or not upload.filename:
        return {}, "Izaberite sliku lokacije.", 400

    content = upload.read(MAX_IMAGE_SIZE + 1)

    if len(content) > MAX_IMAGE_SIZE:
        return {}, "Slika može imati najviše 5 MB.", 413

    mimetype = image_type(content)

    if not mimetype or upload.mimetype != mimetype:
        return {}, "Pošaljite ispravnu JPG ili PNG sliku.", 400

    return {"image": content, "image_mimetype": mimetype}, None, None


def read_location(image_required):
    """Čita podatke i sliku iz istog zahteva. Vraća (vrednosti, odgovor sa greškom).

    multipart/form-data: polje "data" je JSON sa podacima, polje "image" je slika.
    Običan JSON zahtev je dozvoljen samo kad slika nije obavezna (izmena).
    """
    request.max_content_length = MAX_REQUEST_SIZE

    if request.mimetype == "multipart/form-data":
        try:
            data = json.loads(request.form.get("data", ""))
        except ValueError:
            data = None
    else:
        data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return None, (jsonify(message="Zahtev mora sadržati JSON podatke."), 400)

    values, errors = validate_location_fields(data)
    status = 400

    if image_required or "image" in request.files:
        image, message, image_status = read_image()
        values.update(image)

        if message:
            errors["image"] = message
            status = image_status

    if errors:
        return None, (jsonify(message="Podaci nisu ispravni.", errors=errors), status)

    return values, None


@bp.get("")
@login_required
def list_locations():
    locations = (
        Location.query
        .options(joinedload(Location.author).load_only(
            User.id, User.first_name, User.last_name, User.profile_image_mimetype))
        .order_by(Location.created_at.desc())
        .all()
    )

    ratings = all_ratings()
    no_rating = {"average_rating": None, "rating_count": 0}

    return jsonify([
        {
            **location.to_dict(), **ratings.get(location.id, no_rating),
            "author": author_summary(location.author),
        }
        for location in locations
    ])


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
    result["author"] = author_summary(location.author)

    return jsonify(result)


@bp.post("")
@role_required(Role.AUTHOR)
def create_location():
    # Podaci i slika se čuvaju zajedno: bez ispravne slike lokacija se ne pravi.
    values, error = read_location(image_required=True)

    if error:
        return error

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

    # Bez nove slike ostaje postojeća.
    values, error = read_location(image_required=location.image is None)

    if error:
        return error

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

    request.max_content_length = MAX_REQUEST_SIZE
    values, message, status = read_image()

    if message:
        return jsonify(message=message, errors={"image": message}), status

    for field, value in values.items():
        setattr(location, field, value)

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
