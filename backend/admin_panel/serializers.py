from django.utils import timezone
from rest_framework import serializers

from events.models import Event
from events.serializers import EventSerializer
from jobs.models import JobPost
from jobs.serializers import JobPostSerializer
from messaging.models import MessageReport, ModerationAssignment
from messaging.serializers import MessageReportSerializer, ModerationAssignmentSerializer
from news.models import NewsPost
from news.serializers import NewsPostSerializer
from posts.models import PostReport
from users.models import Profile
from users.serializers import ProfileAdminSerializer, ProfileSerializer

from .models import AdminAuditLog, SystemSetting


class AdminUserSerializer(ProfileAdminSerializer):
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    first_name = serializers.CharField(source="user.first_name", read_only=True)
    last_name = serializers.CharField(source="user.last_name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta(ProfileAdminSerializer.Meta):
        fields = ProfileAdminSerializer.Meta.fields + (
            "is_active",
            "username",
            "first_name",
            "last_name",
            "email",
        )


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Profile
        fields = (
            "role",
            "approval_status",
            "program",
            "graduation_year",
            "current_occupation",
            "contact_email",
            "contact_phone",
            "bio",
            "directory_visibility",
            "share_email",
            "share_phone",
            "allow_messages",
            "notify_email",
            "notify_sms",
            "notify_in_app",
        )


class RegistrationDecisionSerializer(serializers.Serializer):
    review_notes = serializers.CharField(required=False, allow_blank=True)


class ModeratorAssignSerializer(serializers.Serializer):
    profile_id = serializers.IntegerField()
    notes = serializers.CharField(required=False, allow_blank=True)


class ModeratorRevokeSerializer(serializers.Serializer):
    notes = serializers.CharField(required=False, allow_blank=True)


class ModerationQueueItemSerializer(serializers.Serializer):
    id = serializers.CharField()
    source = serializers.ChoiceField(choices=["post_report", "message_report"])
    status = serializers.CharField()
    reason_code = serializers.CharField(required=False, allow_blank=True)
    details = serializers.CharField(required=False, allow_blank=True)
    created_at = serializers.DateTimeField()
    reporter = ProfileSerializer()
    target_profile = ProfileSerializer(required=False, allow_null=True)
    preview = serializers.CharField(required=False, allow_blank=True)
    object_id = serializers.IntegerField()


class ModerationResolveSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=[
            "dismiss",
            "delete_post",
            "delete_message",
            "mark_action_taken",
        ]
    )
    reason = serializers.CharField(required=False, allow_blank=True)


class JobDecisionSerializer(serializers.Serializer):
    review_feedback = serializers.CharField(required=False, allow_blank=True)


class NewsAdminSerializer(NewsPostSerializer):
    pass


class EventAdminSerializer(EventSerializer):
    pass


class SystemSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemSetting
        fields = (
            "id",
            "key",
            "category",
            "value",
            "default_value",
            "value_type",
            "description",
            "is_editable",
            "updated_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "updated_by",
            "created_at",
            "updated_at",
        )


class SystemSettingUpdateSerializer(serializers.Serializer):
    value = serializers.JSONField()


class AdminAuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source="actor.username", read_only=True)

    class Meta:
        model = AdminAuditLog
        fields = (
            "id",
            "actor",
            "actor_username",
            "module",
            "action",
            "target_type",
            "target_id",
            "result",
            "message",
            "metadata",
            "ip_address",
            "user_agent",
            "created_at",
        )


def serialize_job(job, request):
    return JobPostSerializer(job, context={"request": request}).data


def serialize_news(post, request):
    return NewsAdminSerializer(post, context={"request": request}).data


def serialize_event(event, request):
    return EventAdminSerializer(event, context={"request": request}).data


def serialize_assignment(assignment, request):
    return ModerationAssignmentSerializer(assignment, context={"request": request}).data


def serialize_message_report(report, request):
    return MessageReportSerializer(report, context={"request": request}).data
