from django.contrib.auth.models import User
from django.db.models import Q
from rest_framework import serializers

from connections.models import ConnectionRequest

from .models import Profile


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "first_name", "last_name")


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSummarySerializer(read_only=True)

    class Meta:
        model = Profile
        fields = (
            "id",
            "user",
            "role",
            "approval_status",
            "program",
            "graduation_year",
            "current_occupation",
            "contact_email",
            "contact_phone",
            "bio",
            "profile_picture_url",
            "avatar_version",
            "cover_photo_url",
            "cover_version",
        )
        read_only_fields = ("role", "approval_status", "avatar_version", "cover_version")

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not request:
            return data
        viewer_profile = getattr(request.user, "profile", None)
        is_admin = viewer_profile and viewer_profile.role in {
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }
        is_self = viewer_profile and viewer_profile.id == instance.id
        is_connected = False
        connected_profile_ids = self.context.get("connected_profile_ids")
        if viewer_profile and not is_self:
            if connected_profile_ids is not None:
                is_connected = instance.id in connected_profile_ids
            else:
                is_connected = ConnectionRequest.objects.filter(
                    Q(from_profile=viewer_profile, to_profile=instance)
                    | Q(from_profile=instance, to_profile=viewer_profile),
                    status=ConnectionRequest.Status.ACCEPTED,
                ).exists()
        if not is_admin and not is_self and not is_connected:
            data["contact_email"] = ""
            data["contact_phone"] = ""
        return data


class ProfileAdminSerializer(ProfileSerializer):
    class Meta(ProfileSerializer.Meta):
        fields = ProfileSerializer.Meta.fields + (
            "directory_visibility",
            "share_email",
            "share_phone",
            "allow_messages",
            "notify_email",
            "notify_sms",
            "notify_in_app",
            "terms_accepted_at",
            "privacy_policy_accepted_at",
        )
        read_only_fields = ("avatar_version", "cover_version")
