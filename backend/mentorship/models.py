from django.db import models

from connections.models import Connection
from users.models import Profile


class MentorProfile(models.Model):
    profile = models.OneToOneField(
        Profile, on_delete=models.CASCADE, related_name="mentor_profile"
    )
    expertise = models.CharField(max_length=200, blank=True)
    bio = models.TextField(blank=True)
    availability = models.CharField(max_length=200, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_mentorprofile"


class MentorshipRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        DECLINED = "declined", "Declined"
        SCHEDULED = "scheduled", "Scheduled"
        COMPLETED = "completed", "Completed"

    mentor = models.ForeignKey(
        MentorProfile, on_delete=models.CASCADE, related_name="requests"
    )
    mentee = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="mentorship_requests"
    )
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    scheduled_at = models.DateTimeField(blank=True, null=True)
    scheduled_timezone = models.CharField(max_length=80, blank=True)
    scheduled_location = models.CharField(max_length=255, blank=True)
    session_duration_minutes = models.PositiveSmallIntegerField(blank=True, null=True)
    schedule_note = models.TextField(blank=True)
    approved_at = models.DateTimeField(blank=True, null=True)
    approved_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="approved_mentorship_requests",
        null=True,
        blank=True,
    )
    completed_at = models.DateTimeField(blank=True, null=True)
    completed_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="completed_mentorship_requests",
        null=True,
        blank=True,
    )
    connection = models.OneToOneField(
        Connection,
        on_delete=models.SET_NULL,
        related_name="mentorship_request",
        null=True,
        blank=True,
    )
    conversation = models.ForeignKey(
        "realtime_chat.Conversation",
        on_delete=models.SET_NULL,
        related_name="mentorship_requests",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_mentorshiprequest"
        indexes = [
            models.Index(
                fields=["status", "created_at"],
                name="api_mentors_status_d1d19e_idx",
            ),
            models.Index(
                fields=["scheduled_at", "status"],
                name="api_mentors_schedul_36f919_idx",
            ),
            models.Index(
                fields=["mentee", "status", "updated_at"],
                name="api_mentors_mentee__145cf8_idx",
            ),
            models.Index(
                fields=["mentor", "status", "updated_at"],
                name="api_mentors_mentor__710a80_idx",
            ),
        ]


class MentorshipFeedback(models.Model):
    mentorship = models.ForeignKey(
        MentorshipRequest, on_delete=models.CASCADE, related_name="feedback_entries"
    )
    author = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="mentorship_feedback"
    )
    rating = models.PositiveSmallIntegerField()
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_mentorshipfeedback"
        constraints = [
            models.UniqueConstraint(
                fields=["mentorship", "author"],
                name="unique_mentorship_feedback_author",
            ),
            models.CheckConstraint(
                check=models.Q(rating__gte=1) & models.Q(rating__lte=5),
                name="mentorship_feedback_rating_range",
            ),
        ]
