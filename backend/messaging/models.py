from django.db import models

from users.models import Profile


class Conversation(models.Model):
    participants = models.ManyToManyField(
        Profile, related_name="conversations", db_table="api_conversation_participants"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_conversation"


class Message(models.Model):
    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="messages"
    )
    sender = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="messages_sent"
    )
    body = models.TextField()
    is_flagged = models.BooleanField(default=False)
    flag_reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_message"
