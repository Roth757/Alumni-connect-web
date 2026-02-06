from django.db import models
from django.db.models import Q

from connections.models import Connection
from users.models import Profile


class Conversation(models.Model):
    class Type(models.TextChoices):
        DIRECT = "direct", "Direct"

    type = models.CharField(max_length=20, choices=Type.choices, default=Type.DIRECT)
    connection = models.OneToOneField(
        Connection,
        on_delete=models.SET_NULL,
        related_name="conversation",
        null=True,
        blank=True,
    )
    participants = models.ManyToManyField(
        Profile, related_name="conversations", db_table="api_conversation_participants"
    )
    created_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="conversations_created",
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_conversation"
        indexes = [models.Index(fields=["type", "created_at"])]


class Message(models.Model):
    class ModerationStatus(models.TextChoices):
        CLEAN = "clean", "Clean"
        FLAGGED = "flagged", "Flagged"
        UNDER_REVIEW = "under_review", "Under review"
        ACTION_TAKEN = "action_taken", "Action taken"
        DISMISSED = "dismissed", "Dismissed"

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="messages_sent"
    )
    recipient = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="messages_received",
        null=True,
        blank=True,
    )
    body = models.TextField()
    is_flagged = models.BooleanField(default=False)
    flag_reason = models.TextField(blank=True)
    moderation_status = models.CharField(
        max_length=20,
        choices=ModerationStatus.choices,
        default=ModerationStatus.CLEAN,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    edited_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "api_message"
        indexes = [
            models.Index(fields=["conversation", "created_at"]),
            models.Index(fields=["sender", "created_at"]),
            models.Index(fields=["is_flagged", "created_at"]),
            models.Index(fields=["moderation_status", "created_at"]),
        ]


class ProfileBlock(models.Model):
    blocker = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="blocks_created"
    )
    blocked = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="blocks_received"
    )
    reason = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_profileblock"
        indexes = [
            models.Index(fields=["blocker", "is_active", "created_at"]),
            models.Index(fields=["blocked", "is_active", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["blocker", "blocked"], name="unique_profile_block_pair"
            ),
            models.CheckConstraint(
                check=~Q(blocker=models.F("blocked")),
                name="profile_block_not_self",
            ),
        ]


class ModerationAssignment(models.Model):
    moderator = models.OneToOneField(
        Profile, on_delete=models.CASCADE, related_name="moderation_assignment"
    )
    assigned_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="moderation_assignments_made",
        null=True,
        blank=True,
    )
    is_active = models.BooleanField(default=True)
    notes = models.TextField(blank=True)
    assigned_at = models.DateTimeField(auto_now_add=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "api_moderationassignment"
        indexes = [
            models.Index(fields=["is_active", "assigned_at"]),
            models.Index(fields=["moderator", "is_active"]),
        ]


class MessageReport(models.Model):
    class ReasonCode(models.TextChoices):
        HARASSMENT = "harassment", "Harassment"
        SPAM = "spam", "Spam"
        HATE_SPEECH = "hate_speech", "Hate speech"
        FRAUD = "fraud", "Fraud"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        UNDER_REVIEW = "under_review", "Under review"
        ACTION_TAKEN = "action_taken", "Action taken"
        DISMISSED = "dismissed", "Dismissed"

    message = models.ForeignKey(
        Message, on_delete=models.CASCADE, related_name="reports"
    )
    reporter = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="message_reports_created"
    )
    reported_profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="message_reports_against"
    )
    reason_code = models.CharField(
        max_length=30, choices=ReasonCode.choices, default=ReasonCode.OTHER
    )
    details = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    assigned_moderator = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="assigned_message_reports",
        null=True,
        blank=True,
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    resolution_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_messagereport"
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["assigned_moderator", "status", "created_at"]),
            models.Index(fields=["message", "created_at"]),
            models.Index(fields=["reporter", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["message", "reporter"], name="unique_message_reporter"
            ),
            models.CheckConstraint(
                check=~Q(reporter=models.F("reported_profile")),
                name="message_report_not_self",
            ),
        ]
