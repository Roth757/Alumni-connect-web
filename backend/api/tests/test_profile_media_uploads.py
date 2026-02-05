import shutil
import tempfile
from io import BytesIO

from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from users.models import Profile


def create_user(username, email):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


def build_image_file(name="avatar.png", size=(10, 10), fmt="PNG"):
    buffer = BytesIO()
    image = Image.new("RGB", size, color=(255, 0, 0))
    image.save(buffer, format=fmt)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


class ProfileMediaUploadTests(APITestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = create_user("uploader", "uploader@example.com")
        self.temp_dir = tempfile.mkdtemp()
        self.override = override_settings(MEDIA_ROOT=self.temp_dir)
        self.override.enable()

    def tearDown(self):
        self.override.disable()
        shutil.rmtree(self.temp_dir, ignore_errors=True)

    def test_avatar_upload_requires_auth(self):
        response = self.client.post("/api/v1/profile/me/avatar/")
        self.assertEqual(response.status_code, 401)

    def test_profile_me_includes_versions(self):
        self.client.force_authenticate(user=self.user)
        response = self.client.get("/api/v1/profile/me/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("avatar_version", response.data.get("profile", {}))
        self.assertIn("cover_version", response.data.get("profile", {}))

    @override_settings(PROFILE_PHOTO_MAX_BYTES=10)
    def test_avatar_upload_rejects_large_file(self):
        self.client.force_authenticate(user=self.user)
        upload = SimpleUploadedFile(
            "big.png",
            b"x" * 25,
            content_type="image/png",
        )
        response = self.client.post(
            "/api/v1/profile/me/avatar/",
            {"avatar": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, 400)

    def test_avatar_upload_rejects_invalid_type(self):
        self.client.force_authenticate(user=self.user)
        upload = SimpleUploadedFile(
            "bad.txt",
            b"not-an-image",
            content_type="text/plain",
        )
        response = self.client.post(
            "/api/v1/profile/me/avatar/",
            {"avatar": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, 400)

    def test_avatar_upload_success(self):
        self.client.force_authenticate(user=self.user)
        upload = build_image_file()
        response = self.client.post(
            "/api/v1/profile/me/avatar/",
            {"avatar": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, 200)
        self.user.profile.refresh_from_db()
        self.assertTrue(self.user.profile.profile_picture_url)
        self.assertIn("profile_picture_url", response.data.get("profile", {}))
        self.assertIn("avatar_version", response.data.get("profile", {}))
        self.assertGreaterEqual(self.user.profile.avatar_version, 2)
