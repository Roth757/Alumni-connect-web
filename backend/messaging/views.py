from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator, is_connected
from connections.models import Connection, ConnectionRequest
from users.models import Profile

from .models import (
    Conversation,
    Message,
    MessageReport,
    ModerationAssignment,
    ProfileBlock,
)
from .serializers import (
    ConversationSerializer,
    MessageReportSerializer,
    MessageSerializer,
    ModerationAssignmentSerializer,
    ProfileBlockSerializer,
)


def has_active_block(profile, other):
    if not profile or not other:
        return False
    return ProfileBlock.objects.filter(
        Q(blocker=profile, blocked=other) | Q(blocker=other, blocked=profile),
        is_active=True,
    ).exists()


def get_active_connection(profile, other):
    if not profile or not other:
        return None
    profile_a_id = min(profile.id, other.id)
    profile_b_id = max(profile.id, other.id)
    connection = Connection.objects.filter(
        profile_a_id=profile_a_id,
        profile_b_id=profile_b_id,
        is_active=True,
    ).first()
    if connection:
        return connection

    accepted_request = (
        ConnectionRequest.objects.filter(
            Q(from_profile=profile, to_profile=other)
            | Q(from_profile=other, to_profile=profile),
            status=ConnectionRequest.Status.ACCEPTED,
        )
        .order_by("-updated_at")
        .first()
    )
    if not accepted_request:
        return None
    connection, _ = Connection.objects.get_or_create(
        profile_a_id=profile_a_id,
        profile_b_id=profile_b_id,
        defaults={
            "request": accepted_request,
            "is_active": True,
        },
    )
    return connection


def is_assigned_moderator(profile):
    if not profile:
        return False
    return ModerationAssignment.objects.filter(
        moderator=profile,
        is_active=True,
    ).exists()


def can_review_reports(profile):
    if not profile:
        return False
    if profile.role == Profile.Role.ADMIN:
        return True
    return is_assigned_moderator(profile)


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
            .order_by("-updated_at", "-created_at")
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile is required.")
        participants = serializer.validated_data.get("participants", [])
        participant_ids = {participant.id for participant in participants}
        participant_ids.add(profile.id)
        if len(participant_ids) != 2:
            raise ValidationError("Direct messaging requires exactly two participants.")

        other_participant = next(
            (participant for participant in participants if participant.id != profile.id),
            None,
        )
        if not other_participant:
            raise ValidationError("Recipient profile is required.")
        if has_active_block(profile, other_participant):
            raise PermissionDenied("Messaging is unavailable due to a block.")
        if not is_connected(profile, other_participant):
            raise ValidationError("You can only start conversations with your connections.")

        connection = get_active_connection(profile, other_participant)
        if not connection:
            raise ValidationError("You can only start conversations with active connections.")

        existing = (
            Conversation.objects.prefetch_related("participants__user")
            .filter(type=Conversation.Type.DIRECT, connection=connection)
            .first()
        )
        if existing:
            data = self.get_serializer(existing).data
            return Response(data, status=status.HTTP_200_OK)

        conversation = serializer.save(
            type=Conversation.Type.DIRECT,
            connection=connection,
            created_by=profile,
        )
        conversation.participants.set(participant_ids)
        response_serializer = self.get_serializer(conversation)
        headers = self.get_success_headers(response_serializer.data)
        return Response(
            response_serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )


class MessageViewSet(ApprovedModelViewSet):
    serializer_class = MessageSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Message.objects.none()
        queryset = Message.objects.select_related(
            "sender__user", "recipient__user", "conversation"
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
        recipient = (
            conversation.participants.exclude(id=profile.id).order_by("id").first()
        )
        if recipient and has_active_block(profile, recipient):
            raise PermissionDenied("Messaging is unavailable due to a block.")
        if profile and not is_admin_or_moderator(profile):
            other_participants = conversation.participants.exclude(id=profile.id)
            for participant in other_participants:
                if not is_connected(profile, participant):
                    raise PermissionDenied("You can only message your connections.")
        serializer.save(sender=profile, recipient=recipient)

    def get_permissions(self):
        if self.action in {"partial_update", "update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.sender != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Only the sender can delete this message.")
        instance.delete()


class ProfileBlockViewSet(ApprovedModelViewSet):
    serializer_class = ProfileBlockSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return ProfileBlock.objects.none()
        scope = self.request.query_params.get("scope", "blocking")
        queryset = ProfileBlock.objects.select_related("blocker__user", "blocked__user")
        if scope == "all":
            queryset = queryset.filter(Q(blocker=profile) | Q(blocked=profile))
        elif scope == "blocked_by":
            queryset = queryset.filter(blocked=profile)
        else:
            queryset = queryset.filter(blocker=profile)

        is_active = self.request.query_params.get("is_active")
        if is_active == "true":
            queryset = queryset.filter(is_active=True)
        elif is_active == "false":
            queryset = queryset.filter(is_active=False)
        return queryset.order_by("-updated_at")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        blocked = serializer.validated_data.get("blocked")
        if not blocked:
            raise ValidationError({"blocked": "Blocked profile is required."})
        if blocked == profile:
            raise ValidationError({"blocked": "Cannot block yourself."})

        with transaction.atomic():
            block, created = ProfileBlock.objects.update_or_create(
                blocker=profile,
                blocked=blocked,
                defaults={
                    "reason": serializer.validated_data.get("reason", ""),
                    "is_active": True,
                },
            )

        response_serializer = self.get_serializer(block)
        if created:
            headers = self.get_success_headers(response_serializer.data)
            return Response(
                response_serializer.data,
                status=status.HTTP_201_CREATED,
                headers=headers,
            )
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    def perform_update(self, serializer):
        instance = serializer.instance
        profile = self.get_profile()
        if instance.blocker != profile:
            raise PermissionDenied("Only the blocker can update this block.")
        next_active = serializer.validated_data.get("is_active")
        if next_active is False:
            serializer.save(updated_at=timezone.now())
            return
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.blocker != profile:
            raise PermissionDenied("Only the blocker can remove this block.")
        instance.delete()


class MessageReportViewSet(ApprovedModelViewSet):
    serializer_class = MessageReportSerializer
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return MessageReport.objects.none()
        queryset = MessageReport.objects.select_related(
            "message__conversation",
            "reporter__user",
            "reported_profile__user",
            "assigned_moderator__user",
        )
        if can_review_reports(profile):
            status_filter = self.request.query_params.get("status")
            if status_filter in MessageReport.Status.values:
                queryset = queryset.filter(status=status_filter)
            return queryset.order_by("-created_at")
        if self.action in {"partial_update", "update"} and profile.role == Profile.Role.MODERATOR:
            return queryset.order_by("-created_at")
        return queryset.filter(reporter=profile).order_by("-created_at")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        message = serializer.validated_data.get("message")
        if not message:
            raise ValidationError({"message": "Message is required."})
        if message.sender_id == profile.id:
            raise ValidationError({"message": "You cannot report your own message."})
        if not message.conversation.participants.filter(id=profile.id).exists():
            raise PermissionDenied("You can only report messages from your conversations.")

        with transaction.atomic():
            report, created = MessageReport.objects.update_or_create(
                message=message,
                reporter=profile,
                defaults={
                    "reported_profile": message.sender,
                    "reason_code": serializer.validated_data.get("reason_code"),
                    "details": serializer.validated_data.get("details", ""),
                    "status": MessageReport.Status.PENDING,
                    "assigned_moderator": None,
                    "reviewed_at": None,
                    "resolved_at": None,
                    "resolution_notes": "",
                },
            )
            message.is_flagged = True
            if report.details:
                message.flag_reason = report.details
            if message.moderation_status == Message.ModerationStatus.CLEAN:
                message.moderation_status = Message.ModerationStatus.FLAGGED
            message.save(
                update_fields=["is_flagged", "flag_reason", "moderation_status"]
            )

        response_serializer = self.get_serializer(report)
        if created:
            headers = self.get_success_headers(response_serializer.data)
            return Response(
                response_serializer.data,
                status=status.HTTP_201_CREATED,
                headers=headers,
            )
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not can_review_reports(profile):
            raise PermissionDenied("Only assigned moderators can review reports.")
        instance = serializer.instance

        if "assigned_moderator" in serializer.validated_data and (
            not profile or profile.role != Profile.Role.ADMIN
        ):
            raise PermissionDenied("Only admins can assign moderators.")

        assigned_moderator = serializer.validated_data.get("assigned_moderator")
        if assigned_moderator and not (
            assigned_moderator.role == Profile.Role.ADMIN
            or is_assigned_moderator(assigned_moderator)
        ):
            raise ValidationError(
                {"assigned_moderator": "Assigned profile is not an active moderator."}
            )

        saved = serializer.save()
        status_value = saved.status
        update_fields = []
        if status_value == MessageReport.Status.UNDER_REVIEW and not saved.reviewed_at:
            saved.reviewed_at = timezone.now()
            update_fields.append("reviewed_at")
        if status_value in {MessageReport.Status.ACTION_TAKEN, MessageReport.Status.DISMISSED}:
            if not saved.reviewed_at:
                saved.reviewed_at = timezone.now()
                update_fields.append("reviewed_at")
            saved.resolved_at = timezone.now()
            update_fields.append("resolved_at")
        if update_fields:
            saved.save(update_fields=update_fields)

        message = saved.message
        status_to_moderation = {
            MessageReport.Status.PENDING: Message.ModerationStatus.FLAGGED,
            MessageReport.Status.UNDER_REVIEW: Message.ModerationStatus.UNDER_REVIEW,
            MessageReport.Status.ACTION_TAKEN: Message.ModerationStatus.ACTION_TAKEN,
            MessageReport.Status.DISMISSED: Message.ModerationStatus.DISMISSED,
        }
        next_moderation_status = status_to_moderation.get(status_value)
        if next_moderation_status and message.moderation_status != next_moderation_status:
            message.moderation_status = next_moderation_status
            message.save(update_fields=["moderation_status"])


class ModerationAssignmentViewSet(ApprovedModelViewSet):
    serializer_class = ModerationAssignmentSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return ModerationAssignment.objects.none()
        queryset = ModerationAssignment.objects.select_related(
            "moderator__user", "assigned_by__user"
        )
        if profile.role == Profile.Role.ADMIN:
            return queryset.order_by("-assigned_at")
        return queryset.filter(moderator=profile).order_by("-assigned_at")

    def create(self, request, *args, **kwargs):
        profile = self.get_profile()
        if not profile or profile.role != Profile.Role.ADMIN:
            raise PermissionDenied("Only admins can assign moderators.")
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        moderator = serializer.validated_data.get("moderator")
        if not moderator:
            raise ValidationError({"moderator": "Moderator profile is required."})
        if moderator.role not in {
            Profile.Role.STAFF,
            Profile.Role.MODERATOR,
            Profile.Role.ADMIN,
        }:
            raise ValidationError(
                {"moderator": "Only staff, moderator, or admin profiles can be assigned."}
            )

        assignment, created = ModerationAssignment.objects.update_or_create(
            moderator=moderator,
            defaults={
                "assigned_by": profile,
                "is_active": serializer.validated_data.get("is_active", True),
                "notes": serializer.validated_data.get("notes", ""),
                "revoked_at": None
                if serializer.validated_data.get("is_active", True)
                else timezone.now(),
            },
        )
        response_serializer = self.get_serializer(assignment)
        if created:
            headers = self.get_success_headers(response_serializer.data)
            return Response(
                response_serializer.data,
                status=status.HTTP_201_CREATED,
                headers=headers,
            )
        return Response(response_serializer.data, status=status.HTTP_200_OK)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not profile or profile.role != Profile.Role.ADMIN:
            raise PermissionDenied("Only admins can update moderator assignments.")
        instance = serializer.instance
        if "moderator" in serializer.validated_data and serializer.validated_data.get(
            "moderator"
        ) != instance.moderator:
            raise ValidationError({"moderator": "Moderator cannot be changed for this record."})

        next_active = serializer.validated_data.get("is_active", instance.is_active)
        if next_active and instance.revoked_at:
            serializer.save(revoked_at=None)
            return
        if not next_active:
            serializer.save(revoked_at=timezone.now())
            return
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not profile or profile.role != Profile.Role.ADMIN:
            raise PermissionDenied("Only admins can remove moderator assignments.")
        instance.delete()
