from django.contrib.auth.models import User
from rest_framework import serializers

from users.models import Profile


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(min_length=8, write_only=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("Username already exists.")
        return value

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Email already exists.")
        return value


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if not attrs.get("username") and not attrs.get("email"):
            raise serializers.ValidationError("username or email is required.")
        return attrs


class StartConversationSerializer(serializers.Serializer):
    user_id = serializers.IntegerField()


class SendConnectionRequestSerializer(serializers.Serializer):
    user_id = serializers.IntegerField()
    message = serializers.CharField(required=False, allow_blank=True, max_length=1000)


class ReadConversationSerializer(serializers.Serializer):
    message_id = serializers.IntegerField()


class BlockSerializer(serializers.Serializer):
    user_id = serializers.IntegerField()


class MessageReportSerializer(serializers.Serializer):
    message_id = serializers.IntegerField()
    reason = serializers.CharField(max_length=120)
    details = serializers.CharField(required=False, allow_blank=True, max_length=3000)


def ensure_profile_for_user(user):
    profile, _ = Profile.objects.get_or_create(
        user=user,
        defaults={
            "approval_status": Profile.ApprovalStatus.APPROVED,
            "role": Profile.Role.STUDENT,
            "contact_email": user.email,
        },
    )
    if profile.approval_status != Profile.ApprovalStatus.APPROVED:
        profile.approval_status = Profile.ApprovalStatus.APPROVED
        profile.save(update_fields=["approval_status"])
    return profile

