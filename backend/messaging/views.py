from rest_framework.exceptions import PermissionDenied, ValidationError

from rest_framework.permissions import IsAuthenticated

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator, is_connected

from .models import Conversation, Message
from .serializers import ConversationSerializer, MessageSerializer


class ConversationViewSet(ApprovedModelViewSet):
    serializer_class = ConversationSerializer
    http_method_names = ["get", "post"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Conversation.objects.none()
        return (
            Conversation.objects.prefetch_related("participants__user")
            .filter(participants=profile)
            .distinct()
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        profile = self.get_profile()
        participants = serializer.validated_data.get("participants", [])
        participant_ids = {participant.id for participant in participants}
        if profile:
            participant_ids.add(profile.id)
        if len(participant_ids) < 2:
            raise ValidationError("A conversation requires at least two participants.")
        if profile:
            for participant in participants:
                if not is_connected(profile, participant):
                    raise ValidationError(
                        "You can only start conversations with your connections."
                    )
        conversation = serializer.save()
        conversation.participants.set(participant_ids)


class MessageViewSet(ApprovedModelViewSet):
    serializer_class = MessageSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Message.objects.none()
        queryset = Message.objects.select_related(
            "sender__user", "conversation"
        ).filter(conversation__participants=profile)
        conversation_id = self.request.query_params.get("conversation")
        if conversation_id:
            queryset = queryset.filter(conversation_id=conversation_id)
        return queryset.distinct().order_by("created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        conversation = serializer.validated_data.get("conversation")
        if not conversation:
            raise ValidationError("Conversation is required.")
        if profile not in conversation.participants.all():
            raise PermissionDenied("You are not in this conversation.")
        if profile and not is_admin_or_moderator(profile):
            other_participants = conversation.participants.exclude(id=profile.id)
            for participant in other_participants:
                if not is_connected(profile, participant):
                    raise PermissionDenied("You can only message your connections.")
        serializer.save(sender=profile)

    def get_permissions(self):
        if self.action in {"partial_update", "update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.sender != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Only the sender can delete this message.")
        instance.delete()
