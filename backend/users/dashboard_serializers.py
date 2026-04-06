from rest_framework import serializers

from .models import UserSettings


class UserSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserSettings
        fields = (
            "id",
            "email_notifications_enabled",
            "push_notifications_enabled",
            "event_notifications_enabled",
            "mentorship_notifications_enabled",
            "job_notifications_enabled",
            "csr_notifications_enabled",
            "profile_visibility",
            "network_visibility",
            "activity_visibility",
            "allow_connection_requests",
            "updated_at",
        )
        read_only_fields = ("id", "updated_at")
