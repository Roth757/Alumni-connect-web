from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import Connection, ConnectionRequest
from users.models import Profile


def create_user(
    username,
    email,
    graduation_year=2020,
    first_name="",
    last_name="",
    program="",
    current_occupation="",
):
    user = User.objects.create_user(
        username=username,
        email=email,
        password="pass1234",
        first_name=first_name,
        last_name=last_name,
    )
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
        program=program,
        graduation_year=graduation_year,
        current_occupation=current_occupation,
        contact_email=email,
        contact_phone="123456789",
    )
    return user


class DirectoryTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_directory_search_includes_graduation_year(self):
        viewer = create_user("viewer", "viewer@example.com", graduation_year=2018)
        target = create_user("target", "target@example.com", graduation_year=2022)
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/", {"q": "2022"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)

    def test_contact_details_visible_only_when_connected(self):
        viewer = create_user("viewer2", "viewer2@example.com")
        target = create_user("target2", "target2@example.com")
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/")
        self.assertEqual(response.status_code, 200)
        target_data = next(item for item in response.data if item["id"] == target.profile.id)
        self.assertEqual(target_data["contact_email"], "")
        self.assertEqual(target_data["contact_phone"], "")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=target.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )
        response = self.client.get("/api/v1/profiles/")
        target_data = next(item for item in response.data if item["id"] == target.profile.id)
        self.assertEqual(target_data["contact_email"], target.profile.contact_email)
        self.assertEqual(target_data["contact_phone"], target.profile.contact_phone)

    def test_directory_supports_field_filters(self):
        viewer = create_user("viewer_filters", "viewer_filters@example.com")
        target = create_user(
            "anna_chea",
            "anna_chea@example.com",
            graduation_year=2022,
            first_name="Anna",
            last_name="Chea",
            program="Computer Science",
            current_occupation="Software Engineer",
        )
        other = create_user(
            "ben_ly",
            "ben_ly@example.com",
            graduation_year=2019,
            first_name="Ben",
            last_name="Ly",
            program="Business",
            current_occupation="Operations Analyst",
        )
        self.client.force_authenticate(user=viewer)

        response = self.client.get("/api/v1/profiles/", {"name": "Anna"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"program": "computer"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"graduation_year": "2022"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)

        response = self.client.get("/api/v1/profiles/", {"occupation": "engineer"})
        self.assertEqual(response.status_code, 200)
        ids = {item["id"] for item in response.data}
        self.assertIn(target.profile.id, ids)
        self.assertNotIn(other.profile.id, ids)


class ProfileSuggestionsTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def _suggestions_for(self, user, limit=20):
        self.client.force_authenticate(user=user)
        response = self.client.get(
            "/api/v1/profiles/suggestions/",
            {"limit": limit},
        )
        self.assertEqual(response.status_code, 200)
        return response

    def test_accepted_connections_never_appear_in_suggestions(self):
        viewer = create_user("viewer_suggestion", "viewer_suggestion@example.com")
        nha = create_user("nha_suggestion", "nha_suggestion@example.com")
        other = create_user("other_suggestion", "other_suggestion@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=nha.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(viewer.profile.id, ids)
        self.assertNotIn(nha.profile.id, ids)
        self.assertIn(other.profile.id, ids)

        response = self._suggestions_for(nha)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(viewer.profile.id, ids)

    def test_pending_requests_are_excluded_in_both_directions(self):
        viewer = create_user("viewer_pending", "viewer_pending@example.com")
        pending_sent = create_user("pending_sent", "pending_sent@example.com")
        pending_received = create_user("pending_received", "pending_received@example.com")
        available = create_user("available_pending", "available_pending@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=pending_sent.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        ConnectionRequest.objects.create(
            from_profile=pending_received.profile,
            to_profile=viewer.profile,
            status=ConnectionRequest.Status.PENDING,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(pending_sent.profile.id, ids)
        self.assertNotIn(pending_received.profile.id, ids)
        self.assertIn(available.profile.id, ids)

    def test_declined_or_canceled_can_appear_again(self):
        viewer = create_user("viewer_declined", "viewer_declined@example.com")
        declined = create_user("declined_user", "declined_user@example.com")
        canceled = create_user("canceled_user", "canceled_user@example.com")

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=declined.profile,
            status=ConnectionRequest.Status.DECLINED,
        )
        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=canceled.profile,
            status=ConnectionRequest.Status.CANCELED,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertIn(declined.profile.id, ids)
        self.assertIn(canceled.profile.id, ids)

    def test_regression_nha_connected_record_not_suggested(self):
        viewer = create_user("u_nha_case", "u_nha_case@example.com")
        nha = create_user("nha", "nha_regression@example.com")
        other = create_user("other_nha_case", "other_nha_case@example.com")

        profile_a_id = min(viewer.profile.id, nha.profile.id)
        profile_b_id = max(viewer.profile.id, nha.profile.id)
        Connection.objects.create(
            profile_a_id=profile_a_id,
            profile_b_id=profile_b_id,
            is_active=True,
        )

        response = self._suggestions_for(viewer)
        ids = {item["id"] for item in response.data}
        self.assertNotIn(nha.profile.id, ids)
        self.assertIn(other.profile.id, ids)
