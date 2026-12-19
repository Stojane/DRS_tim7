"""Profil, slika profila i administracija korisnika."""
from io import BytesIO
from warnings import catch_warnings, simplefilter

from flask import Blueprint, jsonify, request, send_file
from PIL import Image
from sqlalchemy.exc import IntegrityError

from ..extensions import db
from ..models import Role, User
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.validation import validate_profile_fields

bp = Blueprint("users", __name__, url_prefix="/api")

MAX_IMAGE_SIZE = 5 * 1024 * 1024
IMAGE_TYPES = {"JPEG": "image/jpeg", "PNG": "image/png"}


@bp.get("/users/me")
@login_required
def my_profile():
    return jsonify(get_current_user().to_dict())


@bp.put("/users/me")
@login_required
def update_profile():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(message="Zahtev mora sadržati JSON podatke."), 400

    values, errors = validate_profile_fields(data)
    if errors:
        return jsonify(message="Podaci nisu ispravni.", errors=errors), 400

    user = get_current_user()
    # Samo osam proverenih polja, bez uloge, lozinke i drugih vrednosti iz zahteva.
    for field, value in values.items():
        setattr(user, field, value)
    try:
        db.session.commit()
    except IntegrityError:
        # Jedinstveni indeks štiti i od istovremenih promena na isti email.
        db.session.rollback()
        if not User.query.filter(User.email == values["email"], User.id != user.id).first():
            raise
        return jsonify(message="Korisnik sa tim emailom već postoji.",
                       errors={"email": "Email je već zauzet."}), 409
    return jsonify(user.to_dict())


def image_type(content):
    """Proveri strukturu i dekodiranje slike pre upisa u bazu."""
    try:
        with catch_warnings():
            simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(content), formats=list(IMAGE_TYPES)) as image:
                mimetype = IMAGE_TYPES[image.format]
                image.verify()
            # verify() ne učitava piksele, pa oštećen JPEG može da prođe prvu proveru.
            with Image.open(BytesIO(content), formats=list(IMAGE_TYPES)) as image:
                image.load()
            return mimetype
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError,
            Image.DecompressionBombWarning):
        return None


@bp.put("/users/me/image")
@login_required
def upload_image():
    # Ograničenje od 5 MB važi za sam fajl. Ostavi prostor za multipart zaglavlja.
    request.max_content_length = MAX_IMAGE_SIZE + 64 * 1024
    upload = request.files.get("image")
    if not upload or not upload.filename:
        return jsonify(message="Izaberite sliku profila."), 400
    content = upload.read(MAX_IMAGE_SIZE + 1)
    if len(content) > MAX_IMAGE_SIZE:
        return jsonify(message="Slika može imati najviše 5 MB."), 413
    mimetype = image_type(content)
    if not mimetype or upload.mimetype != mimetype:
        return jsonify(message="Pošaljite ispravnu JPG ili PNG sliku."), 400

    user = get_current_user()
    user.profile_image = content
    user.profile_image_mimetype = mimetype
    db.session.commit()
    return jsonify(user.to_dict())


@bp.get("/users/<int:user_id>/image")
@login_required
def profile_image(user_id):
    user = db.session.get(User, user_id)
    if user is None or not user.profile_image:
        return jsonify(message="Slika profila nije pronađena."), 404
    response = send_file(BytesIO(user.profile_image), mimetype=user.profile_image_mimetype)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@bp.get("/admin/users")
@role_required(Role.ADMIN)
def list_users():
    # Učitavamo samo polja koja su potrebna za tabelu.
    query = db.select(User.id, User.first_name, User.last_name, User.email, User.role).order_by(User.id)
    return jsonify([dict(row) for row in db.session.execute(query).mappings()])


@bp.delete("/admin/users/<int:user_id>")
@role_required(Role.ADMIN)
def delete_user(user_id):
    if user_id == get_current_user().id:
        return jsonify(message="Ne možete obrisati sopstveni nalog."), 403
    user = db.session.get(User, user_id)
    if user is None:
        return jsonify(message="Korisnik nije pronađen."), 404
    db.session.delete(user)
    db.session.commit()
    return jsonify(message="Korisnik je obrisan.")
