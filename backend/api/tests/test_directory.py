from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import ConnectionRequest
from users.models import Profile


def create_user(username, email, graduation_year=2020):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
        graduation_year=graduation_year,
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
