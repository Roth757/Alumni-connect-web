from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import Conversation, Message


class ConversationSerializer(serializers.ModelSerializer):
    participants_detail = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ("id", "participants", "participants_detail", "created_at")
        read_only_fields = ("created_at",)

    def get_participants_detail(self, obj):
        return ProfileSerializer(
            obj.participants.all(), many=True, context=self.context
        ).data


class MessageSerializer(serializers.ModelSerializer):
    sender_detail = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            "id",
            "conversation",
            "sender",
            "sender_detail",
            "body",
            "is_flagged",
            "flag_reason",
            "created_at",
        )
        read_only_fields = ("sender", "created_at")

    def get_sender_detail(self, obj):
        return ProfileSerializer(obj.sender, context=self.context).data
