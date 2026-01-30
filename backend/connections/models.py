from django.db import models

from users.models import Profile


class ConnectionRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"
        CANCELED = "canceled", "Canceled"

    from_profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="sent_connection_requests"
    )
    to_profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="received_connection_requests"
    )
    message = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_connectionrequest"
        constraints = [
            models.UniqueConstraint(
                fields=["from_profile", "to_profile"],
                name="unique_connection_request",
            )
        ]
