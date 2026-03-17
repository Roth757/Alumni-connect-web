from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from csr.models import CsrInitiative, CsrParticipation
from users.models import Profile


def create_user(username, *, role=Profile.Role.ALUMNI):
    user = User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="pass1234",
    )
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
        contact_email=user.email,
    )
    return user


@override_settings(CSR_PAYMENT_PROVIDER="stub", CSR_PAYMENT_ALLOW_SIMULATION=True)
class CsrFeatureTests(APITestCase):
    def setUp(self):
        self.client = APIClient()
        self.today = timezone.localdate()

    def _initiative_payload(self, **overrides):
        payload = {
            "title": "Campus Donation Drive",
            "description": "Support student welfare initiatives.",
            "objective": "Raise emergency support funds.",
            "category": CsrInitiative.Category.DONATION,
            "funding_goal": "5000.00",
            "start_date": (self.today - timedelta(days=1)).isoformat(),
            "end_date": (self.today + timedelta(days=10)).isoformat(),
            "status": CsrInitiative.Status.DRAFT,
        }
        payload.update(overrides)
        return payload

    def test_only_authorized_personnel_can_create_initiative(self):
        alumni = create_user("csr_alumni")
        manager = create_user("csr_staff", role=Profile.Role.STAFF)

        self.client.force_authenticate(user=alumni)
        forbidden_response = self.client.post(
            "/api/v1/csr/initiatives/",
            self._initiative_payload(),
            format="json",
        )
        self.assertEqual(forbidden_response.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=manager)
        success_response = self.client.post(
            "/api/v1/csr/initiatives/",
            self._initiative_payload(),
            format="json",
        )
        self.assertEqual(success_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(success_response.data["created_by"], manager.profile.id)

    def test_end_date_before_start_date_is_rejected(self):
        manager = create_user("csr_validator", role=Profile.Role.ADMIN)
        self.client.force_authenticate(user=manager)

        response = self.client.post(
            "/api/v1/csr/initiatives/",
            self._initiative_payload(
                start_date=(self.today + timedelta(days=4)).isoformat(),
                end_date=(self.today + timedelta(days=2)).isoformat(),
            ),
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("end_date", response.data)

    def test_volunteer_registration_prevents_duplicates_and_respects_capacity(self):
        manager = create_user("csr_volunteer_manager", role=Profile.Role.MODERATOR)
        volunteer_a = create_user("csr_volunteer_a")
        volunteer_b = create_user("csr_volunteer_b")

        initiative = CsrInitiative.objects.create(
            created_by=manager.profile,
            title="River Cleanup",
            description="Volunteer river cleanup campaign.",
            objective="Clean local waterways.",
            category=CsrInitiative.Category.VOLUNTEER,
            start_date=self.today - timedelta(days=1),
            end_date=self.today + timedelta(days=2),
            status=CsrInitiative.Status.PUBLISHED,
            max_participants=1,
        )

        self.client.force_authenticate(user=volunteer_a)
        first_signup = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/register-volunteer/",
            {},
            format="json",
        )
        self.assertEqual(first_signup.status_code, status.HTTP_201_CREATED)

        duplicate_signup = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/register-volunteer/",
            {},
            format="json",
        )
        self.assertEqual(duplicate_signup.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(user=volunteer_b)
        full_signup = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/register-volunteer/",
            {},
            format="json",
        )
        self.assertEqual(full_signup.status_code, status.HTTP_400_BAD_REQUEST)

        self.client.force_authenticate(user=volunteer_a)
        withdraw = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/withdraw-volunteer/",
            {},
            format="json",
        )
        self.assertEqual(withdraw.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=volunteer_b)
        reopened_signup = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/register-volunteer/",
            {},
            format="json",
        )
        self.assertEqual(reopened_signup.status_code, status.HTTP_201_CREATED)

    def test_payment_verification_updates_amount_raised(self):
        manager = create_user("csr_payment_manager", role=Profile.Role.ADMIN)
        donor = create_user("csr_donor")

        initiative = CsrInitiative.objects.create(
            created_by=manager.profile,
            title="Scholarship Fund",
            description="Raise scholarship support.",
            objective="Fund 10 scholarship recipients.",
            category=CsrInitiative.Category.DONATION,
            funding_goal=Decimal("10000.00"),
            start_date=self.today - timedelta(days=1),
            end_date=self.today + timedelta(days=7),
            status=CsrInitiative.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=donor)
        create_session_response = self.client.post(
            f"/api/v1/csr/initiatives/{initiative.id}/payment-session/",
            {"amount": "25.00"},
            format="json",
        )
        self.assertEqual(create_session_response.status_code, status.HTTP_201_CREATED)
        session_id = create_session_response.data["session_id"]
        verification_token = create_session_response.data["verification_token"]

        verify_response = self.client.post(
            "/api/v1/csr/payments/verify/",
            {
                "session_id": session_id,
                "verification_token": verification_token,
                "status": "success",
            },
            format="json",
        )
        self.assertEqual(verify_response.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_response.data["verified"])

        initiative.refresh_from_db()
        self.assertEqual(initiative.amount_raised, Decimal("25.00"))

        second_verify = self.client.post(
            "/api/v1/csr/payments/verify/",
            {
                "session_id": session_id,
                "verification_token": verification_token,
                "status": "success",
            },
            format="json",
        )
        self.assertEqual(second_verify.status_code, status.HTTP_200_OK)
        initiative.refresh_from_db()
        self.assertEqual(initiative.amount_raised, Decimal("25.00"))

    def test_history_endpoint_returns_contribution_summary(self):
        manager = create_user("csr_history_manager", role=Profile.Role.ADMIN)
        member = create_user("csr_history_member")

        initiative = CsrInitiative.objects.create(
            created_by=manager.profile,
            title="History Test",
            description="History test initiative.",
            objective="Validate summary payload.",
            category=CsrInitiative.Category.DONATION,
            funding_goal=Decimal("100.00"),
            start_date=self.today - timedelta(days=1),
            end_date=self.today + timedelta(days=7),
            status=CsrInitiative.Status.PUBLISHED,
        )

        CsrParticipation.objects.create(
            initiative=initiative,
            user=member.profile,
            participation_type=CsrParticipation.ParticipationType.DONATION,
            amount=Decimal("35.00"),
            payment_status=CsrParticipation.PaymentStatus.SUCCESS,
        )
        CsrParticipation.objects.create(
            initiative=initiative,
            user=member.profile,
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER,
            volunteer_status=CsrParticipation.VolunteerStatus.REGISTERED,
            attendance_status=CsrParticipation.AttendanceStatus.NOT_MARKED,
        )

        self.client.force_authenticate(user=member)
        response = self.client.get("/api/v1/csr/participations/history/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        summary = response.data["summary"]
        self.assertEqual(Decimal(str(summary["total_amount_contributed"])), Decimal("35.00"))
        self.assertEqual(summary["donation_count"], 1)
        self.assertEqual(summary["volunteer_count"], 1)
        self.assertEqual(summary["total_records"], 2)
