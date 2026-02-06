from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import (
    Conversation,
    Message,
    MessageReport,
    ModerationAssignment,
    ProfileBlock,
)


class ConversationSerializer(serializers.ModelSerializer):
    participants_detail = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = (
            "id",
            "type",
            "connection",
            "created_by",
            "participants",
            "participants_detail",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("type", "connection", "created_by", "created_at", "updated_at")

    def get_participants_detail(self, obj):
        return ProfileSerializer(
            obj.participants.all(), many=True, context=self.context
        ).data


class MessageSerializer(serializers.ModelSerializer):
    sender_detail = serializers.SerializerMethodField()
    recipient_detail = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            "id",
            "conversation",
            "sender",
            "sender_detail",
            "recipient",
            "recipient_detail",
            "body",
            "is_flagged",
            "flag_reason",
            "moderation_status",
            "edited_at",
            "deleted_at",
            "created_at",
        )
        read_only_fields = (
            "sender",
            "recipient",
            "is_flagged",
            "flag_reason",
            "moderation_status",
            "edited_at",
            "deleted_at",
            "created_at",
        )

    def get_sender_detail(self, obj):
        return ProfileSerializer(obj.sender, context=self.context).data

    def get_recipient_detail(self, obj):
        if not obj.recipient:
            return None
        return ProfileSerializer(obj.recipient, context=self.context).data


class ProfileBlockSerializer(serializers.ModelSerializer):
    blocker_detail = serializers.SerializerMethodField()
    blocked_detail = serializers.SerializerMethodField()

    class Meta:
        model = ProfileBlock
        fields = (
            "id",
            "blocker",
            "blocker_detail",
            "blocked",
            "blocked_detail",
            "reason",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("blocker", "created_at", "updated_at")

    def get_blocker_detail(self, obj):
        return ProfileSerializer(obj.blocker, context=self.context).data

    def get_blocked_detail(self, obj):
        return ProfileSerializer(obj.blocked, context=self.context).data


class MessageReportSerializer(serializers.ModelSerializer):
    reporter_detail = serializers.SerializerMethodField()
    reported_profile_detail = serializers.SerializerMethodField()
    message_body = serializers.CharField(source="message.body", read_only=True)

    class Meta:
        model = MessageReport
        fields = (
            "id",
            "message",
            "message_body",
            "reporter",
            "reporter_detail",
            "reported_profile",
            "reported_profile_detail",
            "reason_code",
            "details",
            "status",
            "assigned_moderator",
            "reviewed_at",
            "resolved_at",
            "resolution_notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "reporter",
            "reported_profile",
            "reviewed_at",
            "resolved_at",
            "created_at",
            "updated_at",
        )

    def get_reporter_detail(self, obj):
        return ProfileSerializer(obj.reporter, context=self.context).data

    def get_reported_profile_detail(self, obj):
        return ProfileSerializer(obj.reported_profile, context=self.context).data


class ModerationAssignmentSerializer(serializers.ModelSerializer):
    moderator_detail = serializers.SerializerMethodField()
    assigned_by_detail = serializers.SerializerMethodField()

    class Meta:
        model = ModerationAssignment
        fields = (
            "id",
            "moderator",
            "moderator_detail",
            "assigned_by",
            "assigned_by_detail",
            "is_active",
            "notes",
            "assigned_at",
            "revoked_at",
        )
        read_only_fields = ("assigned_by", "assigned_at")

    def get_moderator_detail(self, obj):
        return ProfileSerializer(obj.moderator, context=self.context).data

    def get_assigned_by_detail(self, obj):
        if not obj.assigned_by:
            return None
        return ProfileSerializer(obj.assigned_by, context=self.context).data
