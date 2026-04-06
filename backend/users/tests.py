from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APITestCase

from connections.models import ConnectionRequest
from csr.models import CsrInitiative, CsrVolunteerSignup
from events.models import Event, EventRegistration
from jobs.models import JobApplication, JobPost
from mentorship.models import MentorProfile, MentorshipRequest

from .models import Profile
from .models import UserActivityLog, UserSettings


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


class DashboardFeatureTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="dashboard_user",
            email="dashboard_user@example.com",
            password="pass12345",
            first_name="Dash",
            last_name="Board",
        )
        self.profile = Profile.objects.create(
            user=self.user,
            role=Profile.Role.ALUMNI,
            approval_status=Profile.ApprovalStatus.APPROVED,
            contact_email=self.user.email,
        )
        self.other_user = User.objects.create_user(
            username="other_user",
            email="other_user@example.com",
            password="pass12345",
            first_name="Other",
            last_name="Member",
        )
        self.other_profile = Profile.objects.create(
            user=self.other_user,
            role=Profile.Role.ALUMNI,
            approval_status=Profile.ApprovalStatus.APPROVED,
            contact_email=self.other_user.email,
        )
        self.client.force_authenticate(user=self.user)

    def test_dashboard_summary_aggregates_real_data(self):
        ConnectionRequest.objects.create(
            from_profile=self.profile,
            to_profile=self.other_profile,
            status=ConnectionRequest.Status.ACCEPTED,
            message="Connected",
        )
        another_user = User.objects.create_user(
            username="another_user",
            email="another_user@example.com",
            password="pass12345",
        )
        another_profile = Profile.objects.create(
            user=another_user,
            role=Profile.Role.ALUMNI,
            approval_status=Profile.ApprovalStatus.APPROVED,
            contact_email=another_user.email,
        )
        ConnectionRequest.objects.create(
            from_profile=self.profile,
            to_profile=another_profile,
            status=ConnectionRequest.Status.PENDING,
            message="Pending sent",
        )
        ConnectionRequest.objects.create(
            from_profile=another_profile,
            to_profile=self.profile,
            status=ConnectionRequest.Status.PENDING,
            message="Pending received",
        )

        mentor_profile = MentorProfile.objects.create(profile=self.other_profile)
        MentorshipRequest.objects.create(
            mentor=mentor_profile,
            mentee=self.profile,
            status=MentorshipRequest.Status.APPROVED,
        )

        job_post = JobPost.objects.create(
            posted_by_profile=self.other_profile,
            company_name="Test Co",
            title="Software Engineer",
            job_type=JobPost.JobType.FULL_TIME,
            location="Phnom Penh",
            description="Role description",
            status=JobPost.Status.APPROVED,
        )
        JobApplication.objects.create(
            job_post=job_post,
            applicant_profile=self.profile,
            status=JobApplication.Status.SUBMITTED,
        )

        event = Event.objects.create(
            created_by=self.other_profile,
            title="Alumni Meetup",
            start_at=timezone.now() + timedelta(days=5),
            status=Event.Status.LIVE,
        )
        EventRegistration.objects.create(
            event=event,
            profile=self.profile,
            status=EventRegistration.Status.REGISTERED,
        )

        initiative = CsrInitiative.objects.create(
            created_by=self.other_profile,
            title="Campus Cleanup",
            status=CsrInitiative.Status.PUBLISHED,
        )
        CsrVolunteerSignup.objects.create(
            initiative=initiative,
            volunteer=self.profile,
            status=CsrVolunteerSignup.Status.SIGNED_UP,
        )

        response = self.client.get("/api/v1/dashboard/summary/")
        self.assertEqual(response.status_code, 200)
        metrics = response.data["metrics"]
        self.assertEqual(metrics["connected_networks"], 1)
        self.assertEqual(metrics["pending_connection_requests"]["sent"], 1)
        self.assertEqual(metrics["pending_connection_requests"]["received"], 1)
        self.assertEqual(metrics["active_mentorships"], 1)
        self.assertEqual(metrics["registered_events"], 1)
        self.assertEqual(metrics["csr_participation"], 1)
        self.assertEqual(
            metrics["job_applications_by_status"][JobApplication.Status.SUBMITTED], 1
        )

    def test_account_settings_updates_current_user_only(self):
        response = self.client.patch(
            "/api/v1/account/settings/",
            {
                "email_notifications_enabled": False,
                "network_visibility": UserSettings.Visibility.PRIVATE,
                "allow_connection_requests": False,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        settings = UserSettings.objects.get(user=self.user)
        self.assertFalse(settings.email_notifications_enabled)
        self.assertEqual(settings.network_visibility, UserSettings.Visibility.PRIVATE)
        self.assertFalse(settings.allow_connection_requests)

        self.assertTrue(UserActivityLog.objects.filter(user=self.user).exists())

    def test_dashboard_activity_is_scoped_to_current_user(self):
        UserActivityLog.objects.create(
            user=self.user,
            activity_type=UserActivityLog.ActivityType.PROFILE_UPDATED,
            description="Updated profile information.",
        )
        UserActivityLog.objects.create(
            user=self.other_user,
            activity_type=UserActivityLog.ActivityType.PROFILE_UPDATED,
            description="Should not appear.",
        )

        response = self.client.get("/api/v1/dashboard/activity/", {"page_size": 10})
        self.assertEqual(response.status_code, 200)
        descriptions = [item["description"] for item in response.data["items"]]
        self.assertIn("Updated profile information.", descriptions)
        self.assertNotIn("Should not appear.", descriptions)

    def test_dashboard_activity_does_not_duplicate_login_entries(self):
        self.user.last_login = timezone.now()
        self.user.save(update_fields=["last_login"])
        UserActivityLog.objects.create(
            user=self.user,
            activity_type=UserActivityLog.ActivityType.LOGIN,
            description="Signed in to account.",
        )

        response = self.client.get("/api/v1/dashboard/activity/", {"page_size": 10})
        self.assertEqual(response.status_code, 200)
        login_items = [
            item
            for item in response.data["items"]
            if item["activity_type"] == UserActivityLog.ActivityType.LOGIN
        ]
        self.assertEqual(len(login_items), 1)
