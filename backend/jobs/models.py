from __future__ import annotations

from datetime import timedelta

from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils import timezone

from users.models import Profile


class Company(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    name = models.CharField(max_length=200)
    website = models.URLField(blank=True)
    logo = models.URLField(blank=True)
    contact_email = models.EmailField()
    is_partner = models.BooleanField(default=False)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    review_feedback = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="company_reviews",
        blank=True,
        null=True,
    )
    reviewed_at = models.DateTimeField(blank=True, null=True)
    created_by = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="companies_created",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_company"
        indexes = [
            models.Index(fields=["name"]),
            models.Index(fields=["is_partner"]),
            models.Index(fields=["status"]),
        ]

    def __str__(self) -> str:
        return self.name


class JobPostQuerySet(models.QuerySet):
    def live(self):
        now = timezone.now()
        return self.filter(status=JobPost.Status.APPROVED).filter(
            Q(expires_at__isnull=True) | Q(expires_at__gt=now)
        )

    def moderation_queue(self):
        return self.filter(
            status__in=[JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION]
        )

    def expire_due(self):
        now = timezone.now()
        return self.filter(
            status=JobPost.Status.APPROVED,
            expires_at__isnull=False,
            expires_at__lte=now,
        ).update(status=JobPost.Status.EXPIRED, expired_at=now)


class JobPostManager(models.Manager.from_queryset(JobPostQuerySet)):  # type: ignore[misc]
    pass


class JobPost(models.Model):
    class JobType(models.TextChoices):
        FULL_TIME = "full_time", "Full-time"
        PART_TIME = "part_time", "Part-time"
        INTERNSHIP = "internship", "Internship"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending", "Pending"
        NEEDS_REVISION = "needs_revision", "Needs revision"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        FILLED = "filled", "Filled"
        EXPIRED = "expired", "Expired"

    posted_by_profile = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="job_posts",
        blank=True,
        null=True,
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="job_posts",
        blank=True,
        null=True,
    )
    company_name = models.CharField(max_length=200)
    contact_email = models.EmailField(blank=True)
    title = models.CharField(max_length=200)
    job_type = models.CharField(
        max_length=20,
        choices=JobType.choices,
        default=JobType.FULL_TIME,
    )
    location = models.CharField(max_length=200)
    description = models.TextField()
    description_rich = models.JSONField(blank=True, null=True)
    application_deadline = models.DateField(blank=True, null=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    review_feedback = models.TextField(blank=True, null=True)
    reviewed_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="job_reviews",
        blank=True,
        null=True,
    )
    reviewed_at = models.DateTimeField(blank=True, null=True)
    approved_at = models.DateTimeField(blank=True, null=True)
    published_at = models.DateTimeField(blank=True, null=True)
    filled_at = models.DateTimeField(blank=True, null=True)
    expired_at = models.DateTimeField(blank=True, null=True)
    expires_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = JobPostManager()

    class Meta:
        db_table = "api_jobpost"
        indexes = [
            models.Index(fields=["status", "expires_at"]),
            models.Index(fields=["job_type"]),
            models.Index(fields=["application_deadline"]),
        ]
        constraints = [
            models.CheckConstraint(
                check=(
                    Q(posted_by_profile__isnull=False, company__isnull=True)
                    | Q(posted_by_profile__isnull=True, company__isnull=False)
                ),
                name="jobpost_exactly_one_owner",
            )
        ]

    def __str__(self) -> str:
        return f"{self.title} ({self.company_display})"

    @property
    def company_display(self) -> str:
        return self.company.name if self.company_id else self.company_name

    @property
    def owner_profile(self) -> Profile | None:
        if self.posted_by_profile_id:
            return self.posted_by_profile
        if self.company_id:
            return self.company.created_by
        return None

    @property
    def effective_contact_email(self) -> str:
        if self.contact_email:
            return self.contact_email
        if self.company_id and self.company.contact_email:
            return self.company.contact_email
        if self.posted_by_profile_id:
            return self.posted_by_profile.contact_email
        return ""

    def is_owned_by(self, profile: Profile | None) -> bool:
        if not profile:
            return False
        if self.posted_by_profile_id:
            return self.posted_by_profile_id == profile.id
        return bool(self.company_id and self.company.created_by_id == profile.id)

    def clean(self):
        owner_count = int(bool(self.posted_by_profile_id)) + int(bool(self.company_id))
        if owner_count != 1:
            raise ValidationError(
                {
                    "posted_by_profile": "Exactly one of posted_by_profile or company must be set.",
                    "company": "Exactly one of posted_by_profile or company must be set.",
                }
            )

        if self.company_id and self.company and self.company_name != self.company.name:
            self.company_name = self.company.name

        if not self.company_name:
            raise ValidationError({"company_name": "Company name is required."})

    def save(self, *args, **kwargs):
        now = timezone.now()
        if self.company_id and self.company and not self.company_name:
            self.company_name = self.company.name

        if self.status == self.Status.APPROVED:
            if not self.approved_at:
                self.approved_at = now
            if not self.published_at:
                self.published_at = now
            if not self.expires_at:
                self.expires_at = now + timedelta(days=60)
            self.expired_at = None

        if self.status == self.Status.FILLED and not self.filled_at:
            self.filled_at = now

        if self.status == self.Status.EXPIRED and not self.expired_at:
            self.expired_at = now

        super().save(*args, **kwargs)

    def mark_approved(
        self,
        *,
        review_feedback: str = "",
        reviewed_by: Profile | None = None,
        by_save: bool = True,
    ):
        self.status = self.Status.APPROVED
        now = timezone.now()
        if not self.approved_at:
            self.approved_at = now
        if not self.published_at:
            self.published_at = now
        if not self.expires_at:
            self.expires_at = now + timedelta(days=60)
        self.review_feedback = (review_feedback or "").strip()
        self.reviewed_by = reviewed_by
        self.reviewed_at = now
        if by_save:
            self.save()

    def mark_filled(self, *, by_save: bool = True):
        self.status = self.Status.FILLED
        if not self.filled_at:
            self.filled_at = timezone.now()
        if by_save:
            self.save()

    def refresh_expiry_status(self, *, by_save: bool = True) -> bool:
        if self.status != self.Status.APPROVED:
            return False
        if not self.expires_at:
            return False
        now = timezone.now()
        if now <= self.expires_at:
            return False
        self.status = self.Status.EXPIRED
        if not self.expired_at:
            self.expired_at = now
        if by_save:
            self.save(update_fields=["status", "expired_at", "updated_at"])
        return True

    def can_accept_applications(self) -> bool:
        self.refresh_expiry_status()
        if self.status != self.Status.APPROVED:
            return False
        if self.filled_at or self.status == self.Status.FILLED:
            return False
        today = timezone.localdate()
        if self.application_deadline and self.application_deadline < today:
            return False
        if self.expires_at and self.expires_at <= timezone.now():
            return False
        return True


class JobApplication(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        VIEWED = "viewed", "Viewed"
        CONTACTED = "contacted", "Contacted"
        REJECTED = "rejected", "Rejected"
        HIRED = "hired", "Hired"

    job_post = models.ForeignKey(
        JobPost,
        on_delete=models.CASCADE,
        related_name="applications",
    )
    applicant_profile = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="job_applications",
    )
    resume = models.FileField(upload_to="resumes/%Y/%m/", blank=True, null=True)
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SUBMITTED,
    )
    employer_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_jobapplication"
        constraints = [
            models.UniqueConstraint(
                fields=["job_post", "applicant_profile"],
                name="unique_job_application",
            )
        ]
        indexes = [
            models.Index(fields=["job_post", "status"]),
            models.Index(fields=["applicant_profile"]),
        ]

    def __str__(self) -> str:
        return f"Application<{self.job_post_id}:{self.applicant_profile_id}>"


class JobApplicationAttachment(models.Model):
    application = models.ForeignKey(
        JobApplication,
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    file = models.FileField(upload_to="applications/%Y/%m/")
    original_name = models.CharField(max_length=255, blank=True)
    content_type = models.CharField(max_length=120, blank=True)
    file_size = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_jobapplicationattachment"
        indexes = [
            models.Index(fields=["application", "created_at"]),
        ]

    def save(self, *args, **kwargs):
        if self.file and not self.original_name:
            self.original_name = self.file.name.rsplit("/", 1)[-1]
        if self.file and not self.file_size:
            self.file_size = int(getattr(self.file, "size", 0) or 0)
        super().save(*args, **kwargs)
