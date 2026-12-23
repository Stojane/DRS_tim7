"""Pokretanje iz backend direktorijuma: python -m unittest discover -s tests."""
import json
import os
import unittest
from datetime import date
from io import BytesIO
from unittest.mock import patch

from flask_jwt_extended import create_access_token
from PIL import Image
from sqlalchemy import inspect
from sqlalchemy.engine import make_url

from app import create_app
from app.config import Config
from app.extensions import db
from app.models import Favorite, Rating, Role, User
from app.utils.images import MAX_IMAGE_SIZE


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.getenv("TEST_DATABASE_URL")
    JWT_SECRET_KEY = "test-only-key-for-isolated-user-tests"


def picture(fmt):
    stream = BytesIO()
    Image.new("RGB", (4, 4), "green").save(stream, format=fmt)
    return stream.getvalue()


class UserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        uri = TestConfig.SQLALCHEMY_DATABASE_URI
        if not uri:
            raise RuntimeError("Podesite TEST_DATABASE_URL za praznu MySQL bazu drs_test.")
        url = make_url(uri)
        if (url.get_backend_name() != "mysql" or url.database != "drs_test"
                or url.query or url == make_url(Config.SQLALCHEMY_DATABASE_URI)):
            raise RuntimeError("Testovi zahtevaju zasebnu MySQL bazu drs_test.")
        cls.app = create_app(TestConfig)
        with cls.app.app_context():
            if inspect(db.engine).get_table_names():
                raise RuntimeError("Test baza mora biti prazna.")

    def setUp(self):
        self.client = self.app.test_client()
        redis = patch("app.routes.auth.get_redis")
        redis.start().return_value.exists.return_value = 0
        self.addCleanup(redis.stop)
        self.headers = {}
        with self.app.app_context():
            db.create_all()
            self.addCleanup(self.remove_test_tables)
            for index, role in enumerate(Role.ALL, 1):
                db.session.add(User(
                    id=index, role=role, first_name="Ana", last_name="Anić",
                    email=f"{index}@drs.test", birth_date=date(2000, 1, 1),
                    gender="F", country="Srbija", street="Glavna", street_number="1",
                    password_hash="original",
                ))
                token = create_access_token(identity=str(index))
                self.headers[role] = {"Authorization": f"Bearer {token}"}
            db.session.commit()
        self.user = self.headers[Role.FISHERMAN]
        self.admin = self.headers[Role.ADMIN]

    def remove_test_tables(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def profile(self):
        response = self.client.get("/api/users/me", headers=self.user)
        self.assertEqual(response.status_code, 200)
        return response.json

    def upload(self, content, mime="image/png", filename="slika.png"):
        response = self.client.put("/api/users/me/image", headers=self.user,
                                   data={"image": (BytesIO(content), filename, mime)})
        response.request.input_stream.close()
        return response

    def test_login_required(self):
        for method, path in [
            ("GET", "users/me"), ("PUT", "users/me"), ("PUT", "users/me/image"),
            ("GET", "users/1/image"), ("GET", "admin/users"), ("DELETE", "admin/users/1"),
            ("POST", "locations/1/rating"), ("POST", "locations/1/favorite"),
            ("DELETE", "locations/1/favorite"), ("GET", "users/me/favorites"),
            ("DELETE", "users/me/image"), ("DELETE", "locations/1/comments/1"),
        ]:
            with self.subTest(path=path, method=method):
                response = self.client.open("/api/" + path, method=method)
                self.assertEqual(response.status_code, 401)
                self.assertIn("message", response.json)

    def test_update_only_profile_fields(self):
        before = self.profile()
        fields = dict(first_name="Petar", last_name="Perić", email="petar@drs.test",
                      birth_date="1996-02-29", gender="M", country="Crna Gora",
                      street="Njegoševa", street_number="45a")
        data = dict(fields, id=9, role=Role.ADMIN, created_at="2020-01-01", password="Nova1234",
                    password_hash="nova", profile_image="slika")
        data.update(first_name="  Petar ", email=" PETAR@drs.test ")
        response = self.client.put("/api/users/me", json=data, headers=self.user)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.profile(), {**before, **fields})
        self.assertNotIn("password_hash", response.json)
        with self.app.app_context():
            self.assertEqual(db.session.get(User, 1).password_hash, "original")

    def test_invalid_data_is_not_saved(self):
        before = self.profile()
        invalid = dict(first_name="", last_name=123, email="abc", birth_date="2100-01-01",
                       gender="X", country=" ", street=None, street_number="0" * 11)
        response = self.client.put("/api/users/me", json=invalid, headers=self.user)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(set(response.json["errors"]), set(invalid))
        for data in [[], {}, dict(before, birth_date="2001-02-29")]:
            response = self.client.put("/api/users/me", json=data, headers=self.user)
            self.assertEqual(response.status_code, 400)
        self.assertEqual(self.profile(), before)

    def test_email_conflict_rolls_back_all_changes(self):
        before = self.profile()
        response = self.client.put("/api/users/me", json=before, headers=self.user)
        self.assertEqual(response.status_code, 200)
        data = dict(before, email=" 2@DRS.test ", first_name="Novo")
        response = self.client.put("/api/users/me", json=data, headers=self.user)
        self.assertEqual(response.status_code, 409)
        self.assertIn("email", response.json["errors"])
        self.assertEqual(self.profile(), before)

    def test_images_persist_and_can_be_replaced(self):
        self.assertEqual(self.client.get("/api/users/1/image", headers=self.user).status_code, 404)
        for fmt, mime in [("PNG", "image/png"), ("JPEG", "image/jpeg")]:
            content = picture(fmt)
            response = self.upload(content, mime, "photo." + fmt.lower())
            self.assertEqual(response.status_code, 200)
            self.assertTrue(self.profile()["has_profile_image"])
            response = self.client.get("/api/users/1/image", headers=self.admin)
            self.assertEqual(response.mimetype, mime)
            self.assertEqual(response.data, content)
            self.assertTrue(response.cache_control.no_store)

    def test_image_can_be_removed(self):
        self.upload(picture("PNG"))
        for _ in range(2):
            response = self.client.delete("/api/users/me/image", headers=self.user)
            self.assertEqual(response.status_code, 200)
            self.assertFalse(response.json["has_profile_image"])
        self.assertEqual(self.client.get("/api/users/1/image", headers=self.user).status_code, 404)

    def test_comment_is_deleted_only_by_its_author_or_admin(self):
        path, other = self.create_location(), self.create_location()
        for allowed in [self.user, self.admin]:
            comment = self.client.post(path + "/comments", headers=self.user,
                                       json={"title": "Jutro", "text": "Mirna voda."}).json["id"]
            url = f"{path}/comments/{comment}"
            # Ni autor lokacije ne briše tuđ komentar.
            self.assertEqual(self.client.delete(url, headers=self.headers[Role.AUTHOR]).status_code, 403)
            self.assertEqual(self.client.delete(f"{other}/comments/{comment}", headers=self.user).status_code, 404)
            self.assertEqual(len(self.client.get(path + "/comments", headers=self.user).json), 1)
            self.assertEqual(self.client.delete(url, headers=allowed).status_code, 204)
            self.assertEqual(self.client.delete(url, headers=allowed).status_code, 404)
            self.assertEqual(self.client.get(path + "/comments", headers=self.user).json, [])

    def test_invalid_image_does_not_overwrite_previous_one(self):
        original = picture("PNG")
        self.upload(original)
        response = self.client.put("/api/users/me/image", headers=self.user)
        self.assertEqual(response.status_code, 400)
        for content in [b"", b"tekst", original[:24], picture("GIF"), picture("JPEG")]:
            self.assertEqual(self.upload(content).status_code, 400)
        self.assertEqual(self.client.get("/api/users/1/image", headers=self.user).data, original)

    def test_file_size_excludes_multipart_headers(self):
        content = picture("PNG").ljust(MAX_IMAGE_SIZE, b"\0")
        self.assertEqual(self.upload(content).status_code, 200)
        self.assertEqual(self.upload(content + b"x").status_code, 413)
        self.assertEqual(self.upload(content + b"x" * 70000).status_code, 413)

    def test_admin_only(self):
        for role in [Role.AUTHOR, Role.FISHERMAN]:
            headers = self.headers[role]
            self.assertEqual(self.client.get("/api/admin/users", headers=headers).status_code, 403)
            self.assertEqual(self.client.delete("/api/admin/users/1", headers=headers).status_code, 403)

    def test_admin_list_and_delete(self):
        response = self.client.get("/api/admin/users", headers=self.admin)
        self.assertEqual([row["role"] for row in response.json], list(Role.ALL))
        self.assertNotIn("password_hash", response.json[0])
        self.assertEqual(self.client.delete("/api/admin/users/3", headers=self.admin).status_code, 403)
        self.assertEqual(self.client.delete("/api/admin/users/1", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.delete("/api/admin/users/1", headers=self.admin).status_code, 404)
        self.assertEqual(self.client.get("/api/users/me", headers=self.user).status_code, 401)
        self.assertEqual(len(self.client.get("/api/admin/users", headers=self.admin).json), 2)

    def send_location(self, method, path, image=None, mime="image/png", **changes):
        data = {
            "name": "Dunav", "latitude": 45, "longitude": 19, "water_type": "Reka",
            "target_fish": ["Šaran"], "season": "Leto", "time_of_day": "Jutro",
            "trip_duration_minutes": 180, "difficulty": "BEGINNER", "recommended_anglers": 2,
            "equipment_bait": "Štap", "technique": "Sa obale", **changes,
        }
        form = {"data": json.dumps(data)}
        if image is not None:
            form["image"] = (BytesIO(image), "slika.png", mime)
        response = self.client.open(path, method=method, headers=self.headers[Role.AUTHOR],
                                    data=form, content_type="multipart/form-data")
        response.request.input_stream.close()
        return response

    def create_location(self):
        response = self.send_location("POST", "/api/locations", picture("PNG"))
        self.assertEqual(response.status_code, 201)
        return "/api/locations/" + str(response.json["id"])

    def test_location_is_not_created_without_valid_image(self):
        for image, status in [(None, 400), (b"tekst", 400), (picture("JPEG"), 400),
                              (picture("PNG") + b"x" * MAX_IMAGE_SIZE, 413)]:
            response = self.send_location("POST", "/api/locations", image)
            self.assertEqual(response.status_code, status)
            self.assertIn("image", response.json["errors"])
        response = self.client.post("/api/locations", headers=self.headers[Role.AUTHOR],
                                    json={"name": "Dunav"})
        self.assertEqual(response.status_code, 400)
        response = self.send_location("POST", "/api/locations", picture("PNG"), latitude=91)
        self.assertEqual(set(response.json["errors"]), {"latitude"})
        self.assertEqual(self.client.get("/api/locations", headers=self.user).json, [])

    def test_location_update_keeps_or_replaces_image(self):
        path = self.create_location()
        response = self.send_location("PUT", path, name="Tisa")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get(path + "/image").data, picture("PNG"))
        # Neispravna slika: ne menjaju se ni podaci ni stara slika.
        self.assertEqual(self.send_location("PUT", path, b"tekst", name="Sava").status_code, 400)
        self.assertEqual(self.client.get(path, headers=self.user).json["name"], "Tisa")
        self.assertEqual(self.client.get(path + "/image").data, picture("PNG"))
        response = self.send_location("PUT", path, picture("JPEG"), "image/jpeg")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.get(path + "/image").mimetype, "image/jpeg")

    def test_rating_validation_and_ownership(self):
        path = self.create_location()
        rate = path + "/rating"
        response = self.client.post(rate, headers=self.headers[Role.AUTHOR], json={"value": 5})
        self.assertEqual(response.status_code, 403)
        invalid = [{"value": v} for v in [True, 0, 6, 2.5, "3", None]]
        for data in [[], {}] + invalid:
            with self.subTest(data=data):
                self.assertEqual(self.client.post(rate, headers=self.user, json=data).status_code, 400)
        self.assertIsNone(self.client.get(path, headers=self.user).json["average_rating"])

    def test_rating_replaces_previous_and_updates_average(self):
        path = self.create_location()
        for value in [1, 5]:
            response = self.client.post(path + "/rating", headers=self.user, json={"value": value})
            self.assertEqual(response.json, {"rating_count": 1, "my_rating": value, "average_rating": value})
        self.client.post(path + "/rating", headers=self.admin, json={"value": 2})
        details = self.client.get(path, headers=self.user).json
        self.assertEqual(details["average_rating"], 3.5)
        self.assertEqual(details["rating_count"], 2)
        self.assertEqual(details["my_rating"], 5)
        self.assertIsNone(self.client.get(path, headers=self.headers[Role.AUTHOR]).json["my_rating"])

    def test_location_list_contains_ratings(self):
        rated, unrated = self.create_location(), self.create_location()
        for headers, value in [(self.user, 5), (self.admin, 2)]:
            self.client.post(rated + "/rating", headers=headers, json={"value": value})
        listed = {
            f"/api/locations/{item['id']}": (item["average_rating"], item["rating_count"])
            for item in self.client.get("/api/locations", headers=self.user).json
        }
        self.assertEqual(listed[rated], (3.5, 2))
        self.assertEqual(listed[unrated], (None, 0))

    def test_favorites_are_personal_and_unique(self):
        path = self.create_location()
        url = path + "/favorite"
        favorites = "/api/users/me/favorites"
        for _ in range(2):
            result = self.client.post(url, headers=self.user)
            self.assertEqual(result.json, {"favorite_count": 1, "is_favorite": True})
        self.assertEqual(self.client.get(favorites, headers=self.admin).json, [])
        self.assertFalse(self.client.get(path, headers=self.admin).json["is_favorite"])
        self.client.post(url, headers=self.admin)
        for _ in range(2):
            result = self.client.delete(url, headers=self.user)
            self.assertEqual(result.json, {"favorite_count": 1, "is_favorite": False})
        self.assertEqual(self.client.get(favorites, headers=self.user).json, [])
        self.assertEqual([row["name"] for row in self.client.get(favorites, headers=self.admin).json],
                         ["Dunav"])

    def test_delete_user_and_author_cascades(self):
        path = self.create_location()
        for headers in [self.user, self.admin]:
            self.client.post(path + "/favorite", headers=headers)
            self.client.post(path + "/rating", headers=headers, json={"value": 4})
        self.assertEqual(self.client.delete("/api/admin/users/1", headers=self.admin).status_code, 200)
        details = self.client.get(path, headers=self.admin).json
        self.assertEqual(details["rating_count"], 1)
        self.assertEqual(details["favorite_count"], 1)
        self.assertEqual(self.client.delete("/api/admin/users/2", headers=self.admin).status_code, 200)
        self.assertEqual(self.client.get(path, headers=self.admin).status_code, 404)
        with self.app.app_context():
            self.assertEqual(Rating.query.count(), 0)
            self.assertEqual(Favorite.query.count(), 0)
        for suffix in ["/rating", "/favorite"]:
            response = self.client.post(path + suffix, headers=self.admin, json={"value": 5})
            self.assertEqual(response.status_code, 404)

    def test_location_deletion_preserves_other_favorites(self):
        first = self.create_location()
        second = self.create_location()
        for path in [first, second]:
            self.client.post(path + "/favorite", headers=self.user)
            self.client.post(path + "/rating", headers=self.user, json={"value": 3})
        response = self.client.delete(first, headers=self.headers[Role.AUTHOR])
        self.assertEqual(response.status_code, 200)
        favorites = self.client.get("/api/users/me/favorites", headers=self.user).json
        self.assertEqual([item["id"] for item in favorites], [int(second.split("/")[-1])])
        with self.app.app_context():
            self.assertEqual(Rating.query.count(), 1)
            self.assertEqual(Favorite.query.count(), 1)
