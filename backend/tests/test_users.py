"""Pokretanje iz backend direktorijuma: python -m unittest discover -s tests."""
import unittest
from datetime import date
from io import BytesIO
from unittest.mock import patch

from flask_jwt_extended import create_access_token
from PIL import Image

from app import create_app
from app.config import Config
from app.extensions import db
from app.models import Role, User
from app.routes.users import MAX_IMAGE_SIZE


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    JWT_SECRET_KEY = "test-only-key-for-isolated-user-tests"


def picture(fmt):
    stream = BytesIO()
    Image.new("RGB", (4, 4), "green").save(stream, format=fmt)
    return stream.getvalue()


class UserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app(TestConfig)

    def setUp(self):
        self.client = self.app.test_client()
        redis = patch("app.routes.auth.get_redis")
        redis.start().return_value.exists.return_value = 0
        self.addCleanup(redis.stop)
        self.headers = {}
        with self.app.app_context():
            db.create_all()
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

    def tearDown(self):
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
