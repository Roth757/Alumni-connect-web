from django.db import models
from django.db.models import F, Q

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
        indexes = [
            models.Index(fields=["to_profile", "status", "created_at"]),
            models.Index(fields=["from_profile", "status", "created_at"]),
            models.Index(fields=["status", "created_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["from_profile", "to_profile"],
                name="unique_connection_request",
            ),
            models.CheckConstraint(
                check=~Q(from_profile=F("to_profile")),
                name="connection_request_not_self",
            ),
        ]


class Connection(models.Model):
    profile_a = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="connections_as_a"
    )
    profile_b = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="connections_as_b"
    )
    request = models.OneToOneField(
        ConnectionRequest,
        on_delete=models.SET_NULL,
        related_name="connection",
        null=True,
        blank=True,
    )
    connected_at = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)
    disconnected_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "api_connection"
        indexes = [
            models.Index(fields=["profile_a", "is_active"]),
            models.Index(fields=["profile_b", "is_active"]),
            models.Index(fields=["is_active", "connected_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["profile_a", "profile_b"], name="unique_connection_pair"
            ),
            models.CheckConstraint(
                check=~Q(profile_a=F("profile_b")),
                name="connection_not_self",
            ),
            models.CheckConstraint(
                check=Q(profile_a__lt=F("profile_b")),
                name="connection_ordered_pair",
            ),
        ]
