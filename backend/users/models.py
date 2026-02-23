from django.conf import settings
from django.contrib.auth.models import User
from django.db import models


class Program(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.name


class UserSession(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="app_sessions",
    )
    session_key = models.CharField(max_length=64, unique=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.CharField(max_length=255, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(blank=True, null=True)
    ended_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        indexes = [models.Index(fields=["user", "last_seen_at"])]

    def __str__(self) -> str:
        return f"{self.user_id}:{self.session_key}"


class Profile(models.Model):
    class Role(models.TextChoices):
        ALUMNI = "alumni", "Alumni"
        STUDENT = "student", "Student"
        STAFF = "staff", "Faculty/Staff"
        ADMIN = "admin", "Admin"
        MODERATOR = "moderator", "Moderator"

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    class DirectoryVisibility(models.TextChoices):
        PUBLIC = "public", "Public"
        ALUMNI = "alumni", "Alumni only"
        PRIVATE = "private", "Private"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)
    approval_status = models.CharField(
        max_length=20, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING
    )
    program = models.CharField(max_length=120, blank=True)
    graduation_year = models.PositiveSmallIntegerField(null=True, blank=True)
    current_occupation = models.CharField(max_length=120, blank=True)
    contact_email = models.EmailField(blank=True)
    contact_phone = models.CharField(max_length=40, blank=True)
    bio = models.TextField(blank=True)
    profile_picture_url = models.URLField(blank=True, default="")
    avatar_version = models.PositiveIntegerField(default=1)
    cover_photo_url = models.URLField(blank=True, default="")
    cover_version = models.PositiveIntegerField(default=1)
    directory_visibility = models.CharField(
        max_length=20,
        choices=DirectoryVisibility.choices,
        default=DirectoryVisibility.ALUMNI,
    )
    share_email = models.BooleanField(default=False)
    share_phone = models.BooleanField(default=False)
    allow_messages = models.BooleanField(default=True)
    notify_email = models.BooleanField(default=True)
    notify_sms = models.BooleanField(default=False)
    notify_in_app = models.BooleanField(default=True)
    google_subject = models.CharField(max_length=255, unique=True, null=True, blank=True)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    privacy_policy_accepted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"{self.user.get_username()} ({self.role})"


def ensure_superuser_profile(user):
    if not user:
        return None

    try:
        profile = user.profile
    except Profile.DoesNotExist:
        profile = None

    if not user.is_superuser:
        return profile
    if not profile:
        return Profile.objects.create(
            user=user,
            role=Profile.Role.ADMIN,
            approval_status=Profile.ApprovalStatus.APPROVED,
            contact_email=user.email or "",
        )

    updates = []
    if profile.role != Profile.Role.ADMIN:
        profile.role = Profile.Role.ADMIN
        updates.append("role")
    if profile.approval_status != Profile.ApprovalStatus.APPROVED:
        profile.approval_status = Profile.ApprovalStatus.APPROVED
        updates.append("approval_status")
    if not profile.contact_email and user.email:
        profile.contact_email = user.email
        updates.append("contact_email")
    if updates:
        profile.save(update_fields=updates)
    return profile
