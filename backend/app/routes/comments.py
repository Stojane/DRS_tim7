from io import BytesIO

from flask import Blueprint, jsonify, request, send_file

from ..extensions import db
from ..models import Comment, Location, Role
from ..utils.auth import get_current_user, login_required, role_required
from ..utils.images import MAX_IMAGE_SIZE, image_type
from ..utils.validation import clean_str

bp = Blueprint("comments", __name__, url_prefix="/api")


@bp.get("/locations/<int:location_id>/comments")
@login_required
def list_comments(location_id):
    if db.session.get(Location, location_id) is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    items = Comment.query.filter_by(
        location_id=location_id
    ).order_by(Comment.id.desc()).all()

    return jsonify([item.to_dict() for item in items])


@bp.post("/locations/<int:location_id>/comments")
@role_required(Role.FISHERMAN, Role.AUTHOR)
def create_comment(location_id):
    if db.session.get(Location, location_id) is None:
        return jsonify(message="Lokacija nije pronađena."), 404

    request.max_content_length = MAX_IMAGE_SIZE + 64 * 1024

    if request.mimetype == "multipart/form-data":
        data = request.form
        upload = request.files.get("image")
    else:
        data = request.get_json(silent=True)
        upload = None

    if data is None or not hasattr(data, "get"):
        return jsonify(message="Podaci nisu ispravni."), 400

    title = clean_str(data, "title")
    text = clean_str(data, "text")
    errors = {}

    if not title or len(title) > 150:
        errors["title"] = "Naslov mora imati od 1 do 150 karaktera."

    if not text or len(text) > 10000:
        errors["text"] = "Tekst mora imati od 1 do 10000 karaktera."

    if errors:
        return jsonify(message="Podaci nisu ispravni.", errors=errors), 400

    image = None
    mimetype = None

    if upload and upload.filename:
        image = upload.read(MAX_IMAGE_SIZE + 1)

        if len(image) > MAX_IMAGE_SIZE:
            return jsonify(message="Slika može imati najviše 5 MB."), 413

        mimetype = image_type(image)

        if not mimetype or upload.mimetype != mimetype:
            return jsonify(message="Pošaljite ispravnu JPG ili PNG sliku."), 400

    item = Comment(
        user_id=get_current_user().id,
        location_id=location_id,
        title=title,
        text=text,
        image=image,
        image_mimetype=mimetype,
    )

    db.session.add(item)
    db.session.commit()

    return jsonify(item.to_dict()), 201


@bp.delete("/locations/<int:location_id>/comments/<int:comment_id>")
@login_required
def delete_comment(location_id, comment_id):
    item = db.session.get(Comment, comment_id)

    if item is None or item.location_id != location_id:
        return jsonify(message="Komentar nije pronađen."), 404

    user = get_current_user()

    if item.user_id != user.id and user.role != Role.ADMIN:
        return jsonify(message="Možete obrisati samo svoj komentar."), 403

    db.session.delete(item)
    db.session.commit()

    return "", 204


@bp.get("/locations/<int:location_id>/comments/<int:comment_id>/image")
@login_required
def comment_image(location_id, comment_id):
    item = db.session.get(Comment, comment_id)

    if item is None or item.location_id != location_id or not item.image:
        return jsonify(message="Slika nije pronađena."), 404

    response = send_file(BytesIO(item.image), mimetype=item.image_mimetype)
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"

    return response