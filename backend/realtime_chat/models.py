import uuid

from django.db import models
from django.db.models import F, Q

from users.models import Profile


class Block(models.Model):
    blocker = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_blocks_created",
    )
    blocked = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_blocks_received",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "chat_block"
        indexes = [
            models.Index(fields=["blocker", "created_at"]),
            models.Index(fields=["blocked", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["blocker", "blocked"],
                name="chat_unique_block_pair",
            ),
            models.CheckConstraint(
                check=~Q(blocker=F("blocked")),
                name="chat_block_not_self",
            ),
        ]


class Conversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user_low = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_conversations_low",
    )
    user_high = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_conversations_high",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "chat_conversation"
        indexes = [
            models.Index(fields=["updated_at"]),
            models.Index(fields=["user_low", "updated_at"]),
            models.Index(fields=["user_high", "updated_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["user_low", "user_high"],
                name="chat_unique_conversation_pair",
            ),
            models.CheckConstraint(
                check=Q(user_low__lt=F("user_high")),
                name="chat_conversation_ordered_pair",
            ),
        ]


class Message(models.Model):
    class Status(models.TextChoices):
        SENT = "sent", "Sent"
        DELIVERED = "delivered", "Delivered"
        READ = "read", "Read"

    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="messages",
    )
    sender = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_messages_sent",
    )
    body = models.TextField()
    client_msg_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SENT,
    )
    delivered_at = models.DateTimeField(null=True, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "chat_message"
        ordering = ["created_at", "id"]
        indexes = [
            models.Index(fields=["conversation", "created_at", "id"]),
            models.Index(fields=["conversation", "status", "id"]),
            models.Index(fields=["sender", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["conversation", "sender", "client_msg_id"],
                name="chat_unique_client_msg_id_per_sender",
            ),
        ]


class ConversationMember(models.Model):
    conversation = models.ForeignKey(
        Conversation,
        on_delete=models.CASCADE,
        related_name="members",
    )
    user = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="conversation_memberships",
    )
    last_read_message = models.ForeignKey(
        Message,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
    )
    last_read_at = models.DateTimeField(null=True, blank=True)
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "chat_conversation_member"
        indexes = [
            models.Index(fields=["user", "conversation"]),
            models.Index(fields=["conversation", "user"]),
            models.Index(fields=["conversation", "last_read_message"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["conversation", "user"],
                name="chat_unique_conversation_member",
            ),
        ]


class MessageReport(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        REVIEWED = "reviewed", "Reviewed"

    message = models.ForeignKey(
        Message,
        on_delete=models.CASCADE,
        related_name="reports",
    )
    reporter = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="chat_reports_created",
    )
    reason = models.CharField(max_length=120)
    details = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    reviewed_by = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="chat_reports_reviewed",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "chat_message_report"
        indexes = [
            models.Index(fields=["reporter", "created_at"]),
            models.Index(fields=["message", "created_at"]),
            models.Index(fields=["status", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["message", "reporter"],
                name="chat_unique_message_report_pair",
            ),
        ]
