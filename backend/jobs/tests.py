from __future__ import annotations

from datetime import timedelta

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from .models import JobApplication, JobPost
from users.models import Profile


def create_user(
    username: str,
    *,
    role: str = Profile.Role.ALUMNI,
    is_staff: bool = False,
) -> User:
    user = User.objects.create_user(
        username=username,
        email=f"{username}@example.com",
        password="pass1234",
    )
    user.is_staff = is_staff
    user.save(update_fields=["is_staff"])
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
        contact_email=user.email,
    )
    return user


def create_job(
    owner: User,
    *,
    status_value: str = JobPost.Status.PENDING,
    expires_at=None,
    application_deadline=None,
) -> JobPost:
    return JobPost.objects.create(
        posted_by_profile=owner.profile,
        company_name="Acme Corp",
        title="Software Engineer",
        description="Build alumni products.",
        job_type=JobPost.JobType.FULL_TIME,
        location="Phnom Penh",
        application_deadline=application_deadline
        or (timezone.localdate() + timedelta(days=30)),
        status=status_value,
        expires_at=expires_at,
    )


class JobBoardFeatureTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_creating_job_as_normal_user_defaults_to_pending(self):
        alumni = create_user("job_creator", role=Profile.Role.ALUMNI)
        self.client.force_authenticate(user=alumni)

        response = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "Backend Engineer",
                "company_name": "Alumni Ventures",
                "description": "Own backend services.",
                "job_type": JobPost.JobType.FULL_TIME,
                "location": "Remote",
                "application_deadline": (
                    timezone.localdate() + timedelta(days=45)
                ).isoformat(),
                "status": JobPost.Status.APPROVED,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["status"], JobPost.Status.PENDING)
        self.assertEqual(response.data["posted_by_profile"], alumni.profile.id)

    def test_approve_sets_published_and_expires_in_60_days(self):
        moderator = create_user("job_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("job_owner")
        job = create_job(owner)

        self.client.force_authenticate(user=moderator)
        response = self.client.post(f"/api/v1/jobs/{job.id}/approve/", {}, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.APPROVED)
        self.assertIsNotNone(job.published_at)
        self.assertIsNotNone(job.expires_at)
        self.assertEqual((job.expires_at - job.published_at).days, 60)

    def test_expired_jobs_hidden_and_apply_blocked(self):
        owner = create_user("expired_owner")
        applicant = create_user("expired_applicant")
        job = create_job(
            owner,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() - timedelta(days=1),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        list_response = self.client.get("/api/v1/jobs/")
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        ids = {item["id"] for item in list_response.data}
        self.assertNotIn(job.id, ids)

        apply_response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "resume": SimpleUploadedFile(
                    "resume.pdf", b"resume-content", content_type="application/pdf"
                ),
                "message": "Please consider my application.",
            },
            format="multipart",
        )
        self.assertEqual(apply_response.status_code, status.HTTP_403_FORBIDDEN)
        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.EXPIRED)

    def test_request_revision_requires_feedback(self):
        moderator = create_user("revision_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("revision_owner")
        job = create_job(owner)

        self.client.force_authenticate(user=moderator)
        invalid_response = self.client.post(
            f"/api/v1/jobs/{job.id}/request-revision/", {}, format="json"
        )
        self.assertEqual(invalid_response.status_code, status.HTTP_400_BAD_REQUEST)

        valid_response = self.client.post(
            f"/api/v1/jobs/{job.id}/request-revision/",
            {"review_feedback": "Please clarify salary and scope."},
            format="json",
        )
        self.assertEqual(valid_response.status_code, status.HTTP_200_OK)
        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.NEEDS_REVISION)
        self.assertEqual(job.review_feedback, "Please clarify salary and scope.")

    def test_owner_can_edit_revision_job_and_resubmit(self):
        moderator = create_user("resubmit_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("resubmit_owner")
        job = create_job(owner)

        self.client.force_authenticate(user=moderator)
        self.client.post(
            f"/api/v1/jobs/{job.id}/request-revision/",
            {"review_feedback": "Please include key responsibilities."},
            format="json",
        )

        self.client.force_authenticate(user=owner)
        patch_response = self.client.patch(
            f"/api/v1/jobs/{job.id}/",
            {"description": "Updated responsibilities and requirements."},
            format="json",
        )
        self.assertEqual(patch_response.status_code, status.HTTP_200_OK)

        submit_response = self.client.post(f"/api/v1/jobs/{job.id}/submit/", {}, format="json")
        self.assertEqual(submit_response.status_code, status.HTTP_200_OK)
        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.PENDING)

    def test_partner_company_job_post_shows_company_name(self):
        owner = create_user("partner_owner")
        moderator = create_user("partner_moderator", role=Profile.Role.MODERATOR)

        self.client.force_authenticate(user=owner)
        company_response = self.client.post(
            "/api/v1/companies/",
            {
                "name": "Partner Systems",
                "website": "https://partners.example.com",
                "contact_email": "jobs@partners.example.com",
                "is_partner": True,
            },
            format="json",
        )
        self.assertEqual(company_response.status_code, status.HTTP_201_CREATED)
        company_id = company_response.data["id"]

        job_response = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "Partner Internship",
                "company": company_id,
                "description": "12-week internship role.",
                "job_type": JobPost.JobType.INTERNSHIP,
                "location": "On-site",
                "application_deadline": (
                    timezone.localdate() + timedelta(days=20)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(job_response.status_code, status.HTTP_201_CREATED)
        job_id = job_response.data["id"]

        self.client.force_authenticate(user=moderator)
        self.client.post(f"/api/v1/jobs/{job_id}/approve/", {}, format="json")

        self.client.force_authenticate(user=owner)
        detail_response = self.client.get(f"/api/v1/jobs/{job_id}/")
        self.assertEqual(detail_response.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_response.data["company_display"], "Partner Systems")

    def test_employer_can_list_job_applications(self):
        employer = create_user("applications_employer")
        applicant = create_user("applications_applicant")
        job = create_job(
            employer,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        apply_response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "resume": SimpleUploadedFile(
                    "resume.pdf", b"resume-content", content_type="application/pdf"
                ),
                "message": "Interested in this role.",
            },
            format="multipart",
        )
        self.assertEqual(apply_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(JobApplication.objects.filter(job_post=job).count(), 1)

        self.client.force_authenticate(user=employer)
        response = self.client.get(f"/api/v1/jobs/{job.id}/applications/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["applicant_profile"], applicant.profile.id)
