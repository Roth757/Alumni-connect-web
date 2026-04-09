from __future__ import annotations

from datetime import timedelta
import shutil
import tempfile

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from events.models import Notification
from .models import Company, JobApplication, JobApplicationAttachment, JobPost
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
        self.temp_media_root = tempfile.mkdtemp(prefix="jobs-test-media-")
        self.media_override = override_settings(MEDIA_ROOT=self.temp_media_root)
        self.media_override.enable()

    def tearDown(self):
        self.media_override.disable()
        shutil.rmtree(self.temp_media_root, ignore_errors=True)
        super().tearDown()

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

    def test_authorized_creator_still_requires_approval(self):
        moderator = create_user("job_staff_creator", role=Profile.Role.MODERATOR)
        self.client.force_authenticate(user=moderator)

        response = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "Immediate Publish Attempt",
                "company_name": "AUPP Internal",
                "description": "Should still enter moderation.",
                "job_type": JobPost.JobType.FULL_TIME,
                "location": "Remote",
                "application_deadline": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
                "status": JobPost.Status.APPROVED,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["status"], JobPost.Status.PENDING)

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

    def test_request_revision_and_reject_blocked_after_approval(self):
        moderator = create_user("moderation_guard", role=Profile.Role.MODERATOR)
        owner = create_user("moderation_owner")
        job = create_job(owner, status_value=JobPost.Status.APPROVED)

        self.client.force_authenticate(user=moderator)
        revision_response = self.client.post(
            f"/api/v1/jobs/{job.id}/request-revision/",
            {"review_feedback": "Please revise."},
            format="json",
        )
        self.assertEqual(revision_response.status_code, status.HTTP_400_BAD_REQUEST)

        reject_response = self.client.post(
            f"/api/v1/jobs/{job.id}/reject/",
            {"review_feedback": "Rejected after review."},
            format="json",
        )
        self.assertEqual(reject_response.status_code, status.HTTP_400_BAD_REQUEST)

        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.APPROVED)

    def test_authorized_status_changes_require_moderation_actions(self):
        moderator = create_user("direct_status_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("direct_status_owner")
        job = create_job(owner, status_value=JobPost.Status.PENDING)

        self.client.force_authenticate(user=moderator)
        patch_response = self.client.patch(
            f"/api/v1/jobs/{job.id}/",
            {"status": JobPost.Status.APPROVED},
            format="json",
        )

        self.assertEqual(patch_response.status_code, status.HTTP_400_BAD_REQUEST)
        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.PENDING)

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

    def test_owner_can_delete_own_job(self):
        owner = create_user("delete_owner")
        job = create_job(owner, status_value=JobPost.Status.DRAFT)

        self.client.force_authenticate(user=owner)
        response = self.client.delete(f"/api/v1/jobs/{job.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(JobPost.objects.filter(id=job.id).exists())

    def test_admin_can_delete_any_job(self):
        admin = create_user("delete_admin", role=Profile.Role.ADMIN)
        owner = create_user("delete_owner_target")
        job = create_job(owner, status_value=JobPost.Status.APPROVED)

        self.client.force_authenticate(user=admin)
        response = self.client.delete(f"/api/v1/jobs/{job.id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(JobPost.objects.filter(id=job.id).exists())

    def test_moderator_cannot_delete_other_users_job(self):
        moderator = create_user("delete_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("delete_owner_other")
        job = create_job(owner, status_value=JobPost.Status.PENDING)

        self.client.force_authenticate(user=moderator)
        response = self.client.delete(f"/api/v1/jobs/{job.id}/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(JobPost.objects.filter(id=job.id).exists())

    def test_non_owner_cannot_delete_other_users_job(self):
        non_owner = create_user("delete_non_owner")
        owner = create_user("delete_owner_target_user")
        job = create_job(owner, status_value=JobPost.Status.APPROVED)

        self.client.force_authenticate(user=non_owner)
        response = self.client.delete(f"/api/v1/jobs/{job.id}/")

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(JobPost.objects.filter(id=job.id).exists())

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
        self.assertEqual(company_response.data["status"], Company.Status.PENDING)

        self.client.force_authenticate(user=moderator)
        company_approval = self.client.post(
            f"/api/v1/companies/{company_id}/approve/",
            {"review_feedback": "Verified organization details."},
            format="json",
        )
        self.assertEqual(company_approval.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=owner)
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

    def test_apply_without_resume_returns_field_error(self):
        employer = create_user("missing_resume_hiring")
        applicant = create_user("missing_resume_applicant")
        job = create_job(
            employer,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {"message": "Interested in this role."},
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("attachments", response.data)

    def test_apply_json_payload_without_resume_returns_400(self):
        employer = create_user("json_resume_hiring")
        applicant = create_user("json_resume_applicant")
        job = create_job(
            employer,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {"message": "json payload only"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("attachments", response.data)

    def test_apply_with_multiple_attachments_persists_all_files(self):
        hiring_owner = create_user("multi_attach_hiring")
        applicant = create_user("multi_attach_applicant")
        job = create_job(
            hiring_owner,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "attachments": [
                    SimpleUploadedFile(
                        "resume.pdf",
                        b"resume-content",
                        content_type="application/pdf",
                    ),
                    SimpleUploadedFile(
                        "cover-letter.docx",
                        b"letter-content",
                        content_type=(
                            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        ),
                    ),
                ],
                "message": "Please review my profile.",
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        application_id = response.data["id"]
        self.assertEqual(len(response.data.get("attachments", [])), 2)
        self.assertEqual(
            JobApplicationAttachment.objects.filter(application_id=application_id).count(),
            2,
        )

    def test_apply_accepts_jpg_attachment_with_generic_mime_type(self):
        hiring_owner = create_user("jpg_attach_hiring")
        applicant = create_user("jpg_attach_applicant")
        job = create_job(
            hiring_owner,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "attachments": [
                    SimpleUploadedFile(
                        "portfolio.jpg",
                        b"jpg-content",
                        content_type="application/octet-stream",
                    )
                ],
                "message": "Please review my portfolio.",
            },
            format="multipart",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data.get("attachments", [])), 1)

    def test_company_requires_moderation_before_non_staff_can_use_it(self):
        owner = create_user("company_queue_owner")
        self.client.force_authenticate(user=owner)
        company_response = self.client.post(
            "/api/v1/companies/",
            {
                "name": "Queued Partner",
                "website": "https://queued.example.com",
                "contact_email": "hello@queued.example.com",
                "is_partner": True,
            },
            format="json",
        )
        self.assertEqual(company_response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(company_response.data["status"], Company.Status.PENDING)

        job_response = self.client.post(
            "/api/v1/jobs/",
            {
                "title": "Queued Company Role",
                "company": company_response.data["id"],
                "description": "Should fail until approved.",
                "job_type": JobPost.JobType.FULL_TIME,
                "location": "Hybrid",
                "application_deadline": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(job_response.status_code, status.HTTP_403_FORBIDDEN)

    def test_job_review_metadata_is_recorded_on_rejection(self):
        moderator = create_user("review_meta_moderator", role=Profile.Role.MODERATOR)
        owner = create_user("review_meta_owner")
        job = create_job(owner)
        self.client.force_authenticate(user=moderator)

        response = self.client.post(
            f"/api/v1/jobs/{job.id}/reject/",
            {"review_feedback": "Please align responsibilities with title."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        job.refresh_from_db()
        self.assertEqual(job.status, JobPost.Status.REJECTED)
        self.assertEqual(job.reviewed_by_id, moderator.profile.id)
        self.assertIsNotNone(job.reviewed_at)

    def test_apply_duplicate_returns_400_not_500(self):
        employer = create_user("duplicate_apply_employer")
        applicant = create_user("duplicate_apply_applicant")
        job = create_job(
            employer,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )

        self.client.force_authenticate(user=applicant)
        first_response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "resume": SimpleUploadedFile(
                    "resume-1.pdf", b"resume-content-1", content_type="application/pdf"
                ),
                "message": "First attempt.",
            },
            format="multipart",
        )
        self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)

        duplicate_response = self.client.post(
            f"/api/v1/jobs/{job.id}/apply/",
            {
                "resume": SimpleUploadedFile(
                    "resume-2.pdf", b"resume-content-2", content_type="application/pdf"
                ),
                "message": "Second attempt.",
            },
            format="multipart",
        )
        self.assertEqual(duplicate_response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("already applied", str(duplicate_response.data).lower())

    def test_apply_creates_notification_for_job_owner(self):
        employer = create_user("notify_employer")
        applicant = create_user("notify_applicant")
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

        notification = Notification.objects.filter(
            profile=employer.profile,
            type=Notification.Type.JOB_APPLICATION_SUBMITTED,
        ).first()
        self.assertIsNotNone(notification)
        self.assertIn(job.title, notification.title)

    def test_contact_action_notifies_applicant(self):
        employer = create_user("contact_employer")
        applicant = create_user("contact_applicant")
        job = create_job(
            employer,
            status_value=JobPost.Status.APPROVED,
            expires_at=timezone.now() + timedelta(days=20),
            application_deadline=timezone.localdate() + timedelta(days=10),
        )
        application = JobApplication.objects.create(
            job_post=job,
            applicant_profile=applicant.profile,
            resume=SimpleUploadedFile(
                "resume.pdf", b"resume-content", content_type="application/pdf"
            ),
            message="Initial application message.",
        )

        self.client.force_authenticate(user=employer)
        response = self.client.post(
            f"/api/v1/applications/{application.id}/contact/",
            {"note": "Please schedule an interview this week."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        application.refresh_from_db()
        self.assertEqual(application.status, JobApplication.Status.CONTACTED)

        notification = Notification.objects.filter(
            profile=applicant.profile,
            type=Notification.Type.JOB_APPLICATION_CONTACTED,
        ).first()
        self.assertIsNotNone(notification)
        self.assertIn(job.title, notification.title)
        self.assertIn("interview", notification.body.lower())
