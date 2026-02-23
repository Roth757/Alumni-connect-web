from django.contrib.auth.models import User
from rest_framework.test import APITestCase

from .models import Profile


class RegistrationApprovalTests(APITestCase):
    def _registration_payload(self, *, username: str, email: str):
        return {
            "username": username,
            "email": email,
            "password": "pass12345",
            "first_name": "Test",
            "last_name": "User",
            "role": Profile.Role.STUDENT,
            "terms_accepted": True,
            "privacy_accepted": True,
        }

    def test_register_student_creates_pending_profile(self):
        response = self.client.post(
            "/api/v1/auth/register/",
            self._registration_payload(
                username="student_pending",
                email="student_pending@example.com",
            ),
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            response.data["profile"]["approval_status"],
            Profile.ApprovalStatus.PENDING,
        )

    def test_login_rejects_pending_user(self):
        self.client.post(
            "/api/v1/auth/register/",
            self._registration_payload(
                username="pending_login",
                email="pending_login@example.com",
            ),
            format="json",
        )

        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": "pending_login", "password": "pass12345"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data["detail"], "Account pending approval.")

    def test_login_allows_admin_approved_user(self):
        user = User.objects.create_user(
            username="approved_user",
            email="approved_user@example.com",
            password="pass12345",
        )
        Profile.objects.create(
            user=user,
            role=Profile.Role.STUDENT,
            approval_status=Profile.ApprovalStatus.APPROVED,
            contact_email=user.email,
        )

        response = self.client.post(
            "/api/v1/auth/login/",
            {"username": "approved_user", "password": "pass12345"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("token", response.data)


class SuperuserAdminAccessTests(APITestCase):
    def setUp(self):
        self.superuser = User.objects.create_superuser(
            username="root_admin",
            email="root_admin@example.com",
            password="pass12345",
        )
        self.pending_user = User.objects.create_user(
            username="pending_for_admin",
            email="pending_for_admin@example.com",
            password="pass12345",
        )
        self.pending_profile = Profile.objects.create(
            user=self.pending_user,
            role=Profile.Role.STUDENT,
            approval_status=Profile.ApprovalStatus.PENDING,
            contact_email=self.pending_user.email,
        )
        self.client.force_authenticate(user=self.superuser)

    def test_superuser_can_access_profile_me_as_admin(self):
        response = self.client.get("/api/v1/profile/me/")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["profile"]["role"], Profile.Role.ADMIN)
        self.assertEqual(
            response.data["profile"]["approval_status"],
            Profile.ApprovalStatus.APPROVED,
        )

    def test_superuser_can_list_pending_profiles(self):
        response = self.client.get("/api/v1/profiles/", {"approval_status": "pending"})

        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(self.pending_profile.id, ids)

    def test_superuser_can_approve_pending_profile(self):
        response = self.client.patch(
            f"/api/v1/profiles/{self.pending_profile.id}/",
            {"approval_status": Profile.ApprovalStatus.APPROVED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.pending_profile.refresh_from_db()
        self.assertEqual(
            self.pending_profile.approval_status,
            Profile.ApprovalStatus.APPROVED,
        )
