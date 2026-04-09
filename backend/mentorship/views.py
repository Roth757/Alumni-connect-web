from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator
from connections.models import ConnectionRequest
from realtime_chat.services import ensure_connection_pair, find_or_create_conversation
from users.models import Profile

from .models import MentorProfile, MentorshipFeedback, MentorshipRequest
from .serializers import (
    MentorProfileSerializer,
    MentorshipFeedbackSerializer,
    MentorshipRequestSerializer,
    MentorshipScheduleSerializer,
)


ACTIVE_MENTORSHIP_STATUSES = {
    MentorshipRequest.Status.APPROVED,
    MentorshipRequest.Status.SCHEDULED,
}


def parse_bool(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, str):
        normalized = value.strip().lower()
        if normalized in {"1", "true", "yes", "on"}:
            return True
        if normalized in {"0", "false", "no", "off"}:
            return False
    return None


class MentorProfileViewSet(ApprovedModelViewSet):
    serializer_class = MentorProfileSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return MentorProfile.objects.none()

        queryset = MentorProfile.objects.select_related("profile__user")
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(
                Q(is_active=True) | Q(profile=profile),
                profile__approval_status=Profile.ApprovalStatus.APPROVED,
            )

        q = (self.request.query_params.get("q") or "").strip()
        if q:
            queryset = queryset.filter(
                Q(expertise__icontains=q)
                | Q(bio__icontains=q)
                | Q(availability__icontains=q)
                | Q(profile__program__icontains=q)
                | Q(profile__current_occupation__icontains=q)
                | Q(profile__user__first_name__icontains=q)
                | Q(profile__user__last_name__icontains=q)
                | Q(profile__user__username__icontains=q)
            )

        field_of_study = (self.request.query_params.get("field_of_study") or "").strip()
        if field_of_study:
            queryset = queryset.filter(profile__program__icontains=field_of_study)

        industry = (self.request.query_params.get("industry") or "").strip()
        if industry:
            queryset = queryset.filter(
                Q(profile__current_occupation__icontains=industry)
                | Q(expertise__icontains=industry)
                | Q(bio__icontains=industry)
            )

        available = parse_bool(self.request.query_params.get("available"))
        if available is not None:
            queryset = queryset.filter(is_active=available)

        return queryset.order_by("-is_active", "-updated_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile is required.")
        if not is_admin_or_moderator(profile) and profile.role != Profile.Role.ALUMNI:
            raise PermissionDenied(
                "Only alumni, admins, and moderators can create mentor profiles."
            )
        if MentorProfile.objects.filter(profile=profile).exists():
            raise ValidationError("Mentor profile already exists.")
        serializer.save(profile=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this mentor profile.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this mentor profile.")
        instance.delete()


class MentorshipRequestViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipRequestSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipRequest.objects.select_related(
            "mentor__profile__user",
            "mentee__user",
            "approved_by__user",
            "completed_by__user",
            "connection",
            "conversation",
        )
        if not is_admin_or_moderator(profile):
            if not profile:
                return MentorshipRequest.objects.none()
            queryset = queryset.filter(Q(mentee=profile) | Q(mentor__profile=profile))

        status_filter = self.request.query_params.get("status")
        if status_filter in MentorshipRequest.Status.values:
            queryset = queryset.filter(status=status_filter)

        role_scope = (self.request.query_params.get("role") or "").strip().lower()
        if role_scope == "mentor" and profile:
            queryset = queryset.filter(mentor__profile=profile)
        elif role_scope == "mentee" and profile:
            queryset = queryset.filter(mentee=profile)

        active = parse_bool(self.request.query_params.get("active"))
        if active is True:
            queryset = queryset.filter(status__in=ACTIVE_MENTORSHIP_STATUSES)
        elif active is False:
            queryset = queryset.exclude(status__in=ACTIVE_MENTORSHIP_STATUSES)

        return queryset.order_by("-updated_at", "-created_at")

    def _is_mentor(self, profile, mentorship):
        return bool(profile and mentorship.mentor.profile_id == profile.id)

    def _is_mentee(self, profile, mentorship):
        return bool(profile and mentorship.mentee_id == profile.id)

    def _can_manage_participant_transition(self, profile, mentorship):
        if not profile:
            return False
        if is_admin_or_moderator(profile):
            return True
        return self._is_mentor(profile, mentorship) or self._is_mentee(profile, mentorship)

    def _ensure_connection_and_conversation(self, mentorship):
        mentorship_message = (mentorship.message or "").strip()
        request_message = mentorship_message[:1000]
        connection_request, _ = ConnectionRequest.objects.update_or_create(
            from_profile=mentorship.mentee,
            to_profile=mentorship.mentor.profile,
            defaults={
                "status": ConnectionRequest.Status.ACCEPTED,
                "message": request_message,
            },
        )
        connection = ensure_connection_pair(
            mentorship.mentee,
            mentorship.mentor.profile,
            request_obj=connection_request,
        )
        conversation = find_or_create_conversation(
            mentorship.mentee,
            mentorship.mentor.profile,
        )
        return connection, conversation

    def _apply_status_transition(self, mentorship, profile, next_status, payload):
        if next_status not in MentorshipRequest.Status.values:
            raise ValidationError({"status": "Invalid mentorship status."})

        is_admin = is_admin_or_moderator(profile)
        is_mentor = self._is_mentor(profile, mentorship)
        is_mentee = self._is_mentee(profile, mentorship)
        current_status = mentorship.status

        if next_status == MentorshipRequest.Status.PENDING:
            raise ValidationError({"status": "Cannot transition back to pending."})

        if next_status == MentorshipRequest.Status.APPROVED:
            if current_status != MentorshipRequest.Status.PENDING:
                raise ValidationError({"status": "Only pending requests can be approved."})
            if not (is_admin or is_mentor):
                raise PermissionDenied("Only the mentor can approve this request.")
            connection, conversation = self._ensure_connection_and_conversation(mentorship)
            mentorship.status = MentorshipRequest.Status.APPROVED
            mentorship.approved_at = timezone.now()
            mentorship.approved_by = profile
            mentorship.completed_at = None
            mentorship.completed_by = None
            mentorship.connection = connection
            mentorship.conversation = conversation
            mentorship.save(
                update_fields=[
                    "status",
                    "approved_at",
                    "approved_by",
                    "completed_at",
                    "completed_by",
                    "connection",
                    "conversation",
                    "updated_at",
                ]
            )
            return mentorship

        if next_status == MentorshipRequest.Status.DECLINED:
            if current_status != MentorshipRequest.Status.PENDING:
                raise ValidationError({"status": "Only pending requests can be declined."})
            if not (is_admin or is_mentor):
                raise PermissionDenied("Only the mentor can decline this request.")
            mentorship.status = MentorshipRequest.Status.DECLINED
            mentorship.scheduled_at = None
            mentorship.scheduled_timezone = ""
            mentorship.scheduled_location = ""
            mentorship.session_duration_minutes = None
            mentorship.schedule_note = ""
            mentorship.save(
                update_fields=[
                    "status",
                    "scheduled_at",
                    "scheduled_timezone",
                    "scheduled_location",
                    "session_duration_minutes",
                    "schedule_note",
                    "updated_at",
                ]
            )
            return mentorship

        if next_status == MentorshipRequest.Status.SCHEDULED:
            if current_status not in {
                MentorshipRequest.Status.APPROVED,
                MentorshipRequest.Status.SCHEDULED,
            }:
                raise ValidationError(
                    {"status": "Mentorship must be approved before scheduling."}
                )
            if not (is_admin or is_mentor or is_mentee):
                raise PermissionDenied(
                    "Only mentorship participants can schedule mentorship sessions."
                )
            serializer = MentorshipScheduleSerializer(data=payload)
            serializer.is_valid(raise_exception=True)
            schedule_data = serializer.validated_data
            connection, conversation = self._ensure_connection_and_conversation(mentorship)

            mentorship.status = MentorshipRequest.Status.SCHEDULED
            mentorship.scheduled_at = schedule_data["scheduled_at"]
            if "scheduled_timezone" in schedule_data:
                mentorship.scheduled_timezone = schedule_data["scheduled_timezone"]
            if "scheduled_location" in schedule_data:
                mentorship.scheduled_location = schedule_data["scheduled_location"]
            if "session_duration_minutes" in schedule_data:
                mentorship.session_duration_minutes = schedule_data["session_duration_minutes"]
            if "schedule_note" in schedule_data:
                mentorship.schedule_note = schedule_data["schedule_note"]
            mentorship.connection = connection
            mentorship.conversation = conversation
            mentorship.save(
                update_fields=[
                    "status",
                    "scheduled_at",
                    "scheduled_timezone",
                    "scheduled_location",
                    "session_duration_minutes",
                    "schedule_note",
                    "connection",
                    "conversation",
                    "updated_at",
                ]
            )
            return mentorship

        if next_status == MentorshipRequest.Status.COMPLETED:
            if current_status not in {
                MentorshipRequest.Status.APPROVED,
                MentorshipRequest.Status.SCHEDULED,
            }:
                raise ValidationError({"status": "Only active mentorships can be completed."})
            if not (is_admin or is_mentor or is_mentee):
                raise PermissionDenied(
                    "Only mentorship participants can complete mentorships."
                )
            connection, conversation = self._ensure_connection_and_conversation(mentorship)
            mentorship.status = MentorshipRequest.Status.COMPLETED
            mentorship.completed_at = timezone.now()
            mentorship.completed_by = profile
            mentorship.connection = connection
            mentorship.conversation = conversation
            mentorship.save(
                update_fields=[
                    "status",
                    "completed_at",
                    "completed_by",
                    "connection",
                    "conversation",
                    "updated_at",
                ]
            )
            return mentorship

        raise ValidationError({"status": "Unsupported mentorship status transition."})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile is required.")
        if not is_admin_or_moderator(profile) and profile.role != Profile.Role.STUDENT:
            raise PermissionDenied("Only students can request mentorship.")

        mentor = serializer.validated_data.get("mentor")
        if not mentor:
            raise ValidationError({"mentor": "Mentor is required."})
        if mentor.profile_id == profile.id:
            raise ValidationError({"mentor": "Cannot request mentorship from yourself."})
        if mentor.profile.role != Profile.Role.ALUMNI:
            raise ValidationError({"mentor": "Only alumni mentors can receive requests."})
        if not mentor.is_active:
            raise ValidationError({"mentor": "Mentor is not accepting requests."})

        with transaction.atomic():
            existing = (
                MentorshipRequest.objects.select_for_update()
                .filter(mentor=mentor, mentee=profile)
                .order_by("-updated_at", "-id")
                .first()
            )
            if existing:
                if existing.status in {
                    MentorshipRequest.Status.PENDING,
                    MentorshipRequest.Status.APPROVED,
                    MentorshipRequest.Status.SCHEDULED,
                }:
                    raise ValidationError(
                        {
                            "detail": "An active mentorship request already exists with this mentor."
                        }
                    )
                existing.status = MentorshipRequest.Status.PENDING
                existing.message = serializer.validated_data.get("message", "")
                existing.scheduled_at = None
                existing.scheduled_timezone = ""
                existing.scheduled_location = ""
                existing.session_duration_minutes = None
                existing.schedule_note = ""
                existing.approved_at = None
                existing.approved_by = None
                existing.completed_at = None
                existing.completed_by = None
                existing.connection = None
                existing.conversation = None
                existing.save(
                    update_fields=[
                        "status",
                        "message",
                        "scheduled_at",
                        "scheduled_timezone",
                        "scheduled_location",
                        "session_duration_minutes",
                        "schedule_note",
                        "approved_at",
                        "approved_by",
                        "completed_at",
                        "completed_by",
                        "connection",
                        "conversation",
                        "updated_at",
                    ]
                )
                response_serializer = self.get_serializer(existing)
                return Response(response_serializer.data, status=status.HTTP_200_OK)

            mentorship_request = serializer.save(
                mentee=profile,
                status=MentorshipRequest.Status.PENDING,
            )

        response_serializer = self.get_serializer(mentorship_request)
        headers = self.get_success_headers(response_serializer.data)
        return Response(
            response_serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )

    def partial_update(self, request, *args, **kwargs):
        mentorship = self.get_object()
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile is required.")

        next_status = request.data.get("status")
        if next_status:
            with transaction.atomic():
                mentorship = self._apply_status_transition(
                    mentorship,
                    profile,
                    next_status,
                    request.data,
                )
            return Response(self.get_serializer(mentorship).data)

        if is_admin_or_moderator(profile):
            serializer = self.get_serializer(mentorship, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)

        if self._is_mentee(profile, mentorship) and mentorship.status == MentorshipRequest.Status.PENDING:
            unknown_fields = set(request.data.keys()) - {"message"}
            if unknown_fields:
                raise PermissionDenied("Only the request message can be updated while pending.")
            serializer = self.get_serializer(
                mentorship,
                data={"message": request.data.get("message", mentorship.message)},
                partial=True,
            )
            serializer.is_valid(raise_exception=True)
            serializer.save()
            return Response(serializer.data)

        raise PermissionDenied("Cannot update this mentorship request.")

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        mentorship = self.get_object()
        profile = self.get_profile()
        with transaction.atomic():
            mentorship = self._apply_status_transition(
                mentorship,
                profile,
                MentorshipRequest.Status.APPROVED,
                request.data,
            )
        return Response(self.get_serializer(mentorship).data)

    @action(detail=True, methods=["post"])
    def decline(self, request, pk=None):
        mentorship = self.get_object()
        profile = self.get_profile()
        with transaction.atomic():
            mentorship = self._apply_status_transition(
                mentorship,
                profile,
                MentorshipRequest.Status.DECLINED,
                request.data,
            )
        return Response(self.get_serializer(mentorship).data)

    @action(detail=True, methods=["post"])
    def schedule(self, request, pk=None):
        mentorship = self.get_object()
        profile = self.get_profile()
        with transaction.atomic():
            mentorship = self._apply_status_transition(
                mentorship,
                profile,
                MentorshipRequest.Status.SCHEDULED,
                request.data,
            )
        return Response(self.get_serializer(mentorship).data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        mentorship = self.get_object()
        profile = self.get_profile()
        with transaction.atomic():
            mentorship = self._apply_status_transition(
                mentorship,
                profile,
                MentorshipRequest.Status.COMPLETED,
                request.data,
            )
        return Response(self.get_serializer(mentorship).data)

    @action(detail=True, methods=["post"], url_path="open-chat")
    def open_chat(self, request, pk=None):
        mentorship = self.get_object()
        profile = self.get_profile()
        if not self._can_manage_participant_transition(profile, mentorship):
            raise PermissionDenied("Only mentorship participants can access this chat.")
        if mentorship.status not in {
            MentorshipRequest.Status.APPROVED,
            MentorshipRequest.Status.SCHEDULED,
            MentorshipRequest.Status.COMPLETED,
        }:
            raise ValidationError({"detail": "Mentorship must be approved before chat opens."})

        with transaction.atomic():
            connection, conversation = self._ensure_connection_and_conversation(mentorship)
            mentorship.connection = connection
            mentorship.conversation = conversation
            mentorship.save(update_fields=["connection", "conversation", "updated_at"])

        return Response(
            {
                "mentorship_request_id": mentorship.id,
                "connection_id": mentorship.connection_id,
                "conversation_id": str(mentorship.conversation_id),
                "messaging_url": f"/messaging/{mentorship.conversation_id}",
                "chat_ready": True,
            }
        )

    @action(detail=False, methods=["get"])
    def dashboard(self, request):
        profile = self.get_profile()
        if not profile:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

        queryset = self.get_queryset()
        active_queryset = queryset.filter(status__in=ACTIVE_MENTORSHIP_STATUSES)
        upcoming_queryset = active_queryset.filter(
            scheduled_at__isnull=False,
            scheduled_at__gte=timezone.now(),
        ).order_by("scheduled_at", "id")

        active_payload = self.get_serializer(
            active_queryset.order_by("-updated_at", "-id")[:20], many=True
        ).data
        upcoming_payload = self.get_serializer(upcoming_queryset[:10], many=True).data

        return Response(
            {
                "stats": {
                    "active_total": active_queryset.count(),
                    "active_as_mentor": active_queryset.filter(mentor__profile=profile).count(),
                    "active_as_mentee": active_queryset.filter(mentee=profile).count(),
                    "pending_incoming": queryset.filter(
                        status=MentorshipRequest.Status.PENDING,
                        mentor__profile=profile,
                    ).count(),
                    "pending_outgoing": queryset.filter(
                        status=MentorshipRequest.Status.PENDING,
                        mentee=profile,
                    ).count(),
                    "completed_total": queryset.filter(
                        status=MentorshipRequest.Status.COMPLETED
                    ).count(),
                },
                "active_mentorships": active_payload,
                "upcoming_sessions": upcoming_payload,
            }
        )

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if is_admin_or_moderator(profile):
            instance.delete()
            return
        if instance.mentee == profile and instance.status == MentorshipRequest.Status.PENDING:
            instance.delete()
            return
        raise PermissionDenied("Cannot delete this mentorship request.")


class MentorshipFeedbackViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipFeedbackSerializer
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipFeedback.objects.select_related(
            "author__user",
            "mentorship__mentor__profile__user",
            "mentorship__mentee__user",
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(mentorship__mentee=profile) | Q(mentorship__mentor__profile=profile)
            ).order_by("-created_at")
        return MentorshipFeedback.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        mentorship = serializer.validated_data.get("mentorship")
        if not mentorship:
            raise ValidationError("Mentorship request is required.")
        if not (
            mentorship.mentee_id == profile.id or mentorship.mentor.profile_id == profile.id
        ):
            raise PermissionDenied("Only mentorship participants can leave feedback.")
        if mentorship.status != MentorshipRequest.Status.COMPLETED:
            raise ValidationError("Feedback requires a completed mentorship.")
        if MentorshipFeedback.objects.filter(mentorship=mentorship, author=profile).exists():
            raise ValidationError("You have already submitted feedback for this mentorship.")
        serializer.save(author=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        feedback = serializer.instance
        if not is_admin_or_moderator(profile) and feedback.author_id != profile.id:
            raise PermissionDenied("Cannot edit this feedback.")
        if feedback.mentorship.status != MentorshipRequest.Status.COMPLETED:
            raise ValidationError("Feedback requires a completed mentorship.")
        if (
            "mentorship" in serializer.validated_data
            and serializer.validated_data["mentorship"].id != feedback.mentorship_id
        ):
            raise ValidationError("Cannot move feedback to a different mentorship.")
        serializer.save()
