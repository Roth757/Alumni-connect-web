from unittest.mock import patch

from django.contrib.auth.models import User
from django.test import override_settings
from rest_framework.test import APITestCase

from users.models import Profile


def create_user_with_profile(
    *,
    username: str,
    email: str,
    approval_status: str = Profile.ApprovalStatus.APPROVED,
    google_subject: str | None = None,
) -> User:
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.STUDENT,
        approval_status=approval_status,
        contact_email=email,
        google_subject=google_subject,
    )
    return user


class RegisterAndLoginApprovalTests(APITestCase):
    def test_register_creates_pending_profile_without_tokens(self):
        response = self.client.post(
            "/api/auth/register",
            {
                "username": "pending_user",
                "email": "pending@example.com",
                "password": "pass1234",
                "first_name": "Pending",
                "last_name": "User",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["detail"], "Account pending approval.")
        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)
        user = User.objects.get(username="pending_user")
        self.assertEqual(user.profile.approval_status, Profile.ApprovalStatus.PENDING)

    def test_login_rejects_pending_profile(self):
        create_user_with_profile(
            username="blocked_user",
            email="blocked@example.com",
            approval_status=Profile.ApprovalStatus.PENDING,
        )

        response = self.client.post(
            "/api/auth/login",
            {"username": "blocked_user", "password": "pass1234"},
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data["detail"], "Account pending approval.")

    def test_login_allows_approved_profile(self):
        create_user_with_profile(
            username="approved_user",
            email="approved@example.com",
            approval_status=Profile.ApprovalStatus.APPROVED,
        )

        response = self.client.post(
            "/api/auth/login",
            {"username": "approved_user", "password": "pass1234"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)


@override_settings(GOOGLE_OAUTH_CLIENT_ID="test-google-client-id")
class GoogleAuthViewTests(APITestCase):
    @patch("realtime_chat.views.id_token.verify_oauth2_token")
    def test_links_google_subject_to_existing_user(self, verify_token):
        user = create_user_with_profile(
            username="alice",
            email="alice@example.com",
        )
        verify_token.return_value = {
            "email": "alice@example.com",
            "email_verified": True,
            "sub": "google-sub-1",
            "given_name": "Alice",
            "family_name": "Tester",
        }

        response = self.client.post(
            "/api/auth/google",
            {"id_token": "mock-id-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["id"], user.id)
        user.profile.refresh_from_db()
        self.assertEqual(user.profile.google_subject, "google-sub-1")

    @patch("realtime_chat.views.id_token.verify_oauth2_token")
    def test_uses_google_subject_mapping_before_email(self, verify_token):
        mapped_user = create_user_with_profile(
            username="mapped",
            email="mapped@example.com",
            google_subject="google-sub-2",
        )
        create_user_with_profile(
            username="email_match",
            email="shared@example.com",
        )
        verify_token.return_value = {
            "email": "shared@example.com",
            "email_verified": True,
            "sub": "google-sub-2",
            "given_name": "Mapped",
            "family_name": "User",
        }

        response = self.client.post(
            "/api/auth/google",
            {"id_token": "mock-id-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["user"]["id"], mapped_user.id)

    @patch("realtime_chat.views.id_token.verify_oauth2_token")
    def test_rejects_ambiguous_email_matches(self, verify_token):
        create_user_with_profile(
            username="dup1",
            email="duplicate@example.com",
        )
        create_user_with_profile(
            username="dup2",
            email="duplicate@example.com",
        )
        verify_token.return_value = {
            "email": "duplicate@example.com",
            "email_verified": True,
            "sub": "google-sub-3",
            "given_name": "Dup",
            "family_name": "User",
        }

        response = self.client.post(
            "/api/auth/google",
            {"id_token": "mock-id-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 409)
        self.assertEqual(
            response.data["detail"],
            "Multiple accounts exist with this email. Contact support.",
        )

    @patch("realtime_chat.views.id_token.verify_oauth2_token")
    def test_requests_profile_completion_for_new_google_signup(self, verify_token):
        verify_token.return_value = {
            "email": "new-google@example.com",
            "email_verified": True,
            "sub": "google-sub-4",
            "given_name": "New",
            "family_name": "Google",
        }

        response = self.client.post(
            "/api/auth/google",
            {"id_token": "mock-id-token"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertTrue(response.data["registration_required"])
        self.assertEqual(
            response.data["detail"],
            "Additional profile information is required to complete Google sign-in.",
        )
        self.assertEqual(response.data["google_profile"]["email"], "new-google@example.com")
        self.assertEqual(response.data["missing_fields"], ["terms_accepted", "privacy_accepted", "program"])
        self.assertFalse(User.objects.filter(email="new-google@example.com").exists())

    @patch("realtime_chat.views.id_token.verify_oauth2_token")
    def test_creates_pending_profile_after_google_profile_completion(self, verify_token):
        verify_token.return_value = {
            "email": "complete-google@example.com",
            "email_verified": True,
            "sub": "google-sub-5",
            "given_name": "Complete",
            "family_name": "Google",
        }

        response = self.client.post(
            "/api/auth/google",
            {
                "id_token": "mock-id-token",
                "first_name": "Completed",
                "last_name": "Profile",
                "username": "complete_google",
                "role": Profile.Role.STUDENT,
                "program": "Computer Science",
                "graduation_year": 2026,
                "current_occupation": "Student",
                "contact_phone": "012345678",
                "terms_accepted": True,
                "privacy_accepted": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data["detail"], "Account pending approval.")
        user = User.objects.get(email="complete-google@example.com")
        self.assertEqual(user.first_name, "Completed")
        self.assertEqual(user.last_name, "Profile")
        user.profile.refresh_from_db()
        self.assertEqual(user.profile.program, "Computer Science")
        self.assertEqual(user.profile.graduation_year, 2026)
        self.assertEqual(user.profile.google_subject, "google-sub-5")
