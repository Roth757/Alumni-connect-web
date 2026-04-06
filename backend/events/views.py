import uuid

from django.db import IntegrityError
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile, IsStaffOrAdminOrModerator
from api.viewsets_base import (
    ApprovedModelViewSet,
    is_content_manager,
    notify_event_change,
)

from .models import Event, EventCheckIn, EventRegistration, Notification
from .serializers import (
    EventCheckInSerializer,
    EventRegistrationSerializer,
    EventSerializer,
    NotificationSerializer,
)


def parse_bool_param(value):
    if isinstance(value, bool):
        return value
    if value is None:
        return None
    normalized = str(value).strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    return None


class EventViewSet(ApprovedModelViewSet):
    serializer_class = EventSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = Event.objects.select_related("created_by__user").prefetch_related(
            "registrations"
        )
        if not is_content_manager(profile):
            queryset = queryset.filter(
                status__in={Event.Status.LIVE, Event.Status.COMPLETED}
            )

        timeframe = (
            self.request.query_params.get("timeframe")
            or self.request.query_params.get("tab")
            or ""
        ).strip()
        now = timezone.now()
        if timeframe == "upcoming":
            queryset = queryset.filter(start_at__gte=now)
        elif timeframe == "past":
            queryset = queryset.filter(start_at__lt=now)

        category = self.request.query_params.get("category", "").strip()
        if category and category in Event.Category.values:
            queryset = queryset.filter(category=category)

        status_filter = self.request.query_params.get("status", "").strip()
        if status_filter:
            requested_statuses = [
                value.strip()
                for value in status_filter.split(",")
                if value.strip() in Event.Status.values
            ]
            if requested_statuses:
                queryset = queryset.filter(status__in=requested_statuses)

        query = self.request.query_params.get("q", "").strip()
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(description__icontains=query)
                | Q(location__icontains=query)
            )

        registered = parse_bool_param(self.request.query_params.get("registered"))
        if registered is not None and profile:
            if registered:
                queryset = queryset.filter(
                    registrations__profile=profile
                ).exclude(registrations__status=EventRegistration.Status.CANCELED)
            else:
                queryset = queryset.exclude(
                    Q(registrations__profile=profile)
                    & ~Q(registrations__status=EventRegistration.Status.CANCELED)
                ).distinct()

        if timeframe == "past":
            return queryset.order_by("-start_at", "-id")
        return queryset.order_by("start_at", "id")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [
                IsAuthenticated(),
                IsApprovedProfile(),
                IsStaffOrAdminOrModerator(),
            ]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        event = serializer.save(created_by=profile)
        notify_event_change(event, Notification.Type.EVENT_CREATED)

    def perform_update(self, serializer):
        event = serializer.save()
        notify_event_change(event, Notification.Type.EVENT_UPDATED)


class EventRegistrationViewSet(ApprovedModelViewSet):
    serializer_class = EventRegistrationSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_permissions(self):
        if self.action == "check_in":
            return [
                IsAuthenticated(),
                IsApprovedProfile(),
                IsStaffOrAdminOrModerator(),
            ]
        return super().get_permissions()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        event = serializer.validated_data.get("event")
        if not event:
            raise ValidationError({"error": "Event is required."})

        existing = EventRegistration.objects.filter(event=event, profile=profile).first()
        now = timezone.now()
        if event.status != Event.Status.LIVE:
            raise ValidationError({"error": "This event is not open for registration."})
        if event.start_at <= now:
            raise ValidationError({"error": "Registration is closed for past events."})

        active_count = event.registrations.exclude(
            status=EventRegistration.Status.CANCELED
        ).count()
        if event.capacity is not None and active_count >= event.capacity:
            if not existing or existing.status == EventRegistration.Status.CANCELED:
                raise ValidationError({"error": "This event is full."})

        if existing:
            if existing.status == EventRegistration.Status.CANCELED:
                if event.capacity is not None and active_count >= event.capacity:
                    raise ValidationError({"error": "This event is full."})
                existing.status = EventRegistration.Status.REGISTERED
                existing.checked_in_at = None
                existing.save(update_fields=["status", "checked_in_at", "updated_at"])
                return Response(
                    self.get_serializer(existing).data,
                    status=status.HTTP_200_OK,
                )
            raise ValidationError({"error": "You are already registered for this event."})

        try:
            registration = serializer.save(profile=profile)
        except IntegrityError:
            raise ValidationError({"error": "You are already registered for this event."})

        response_data = self.get_serializer(registration).data
        headers = self.get_success_headers(response_data)
        return Response(
            response_data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )

    def get_queryset(self):
        profile = self.get_profile()
        queryset = EventRegistration.objects.select_related(
            "event", "profile__user"
        )
        if not is_content_manager(profile):
            queryset = queryset.filter(profile=profile)
        event_id = self.request.query_params.get("event")
        if event_id:
            queryset = queryset.filter(event_id=event_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not is_content_manager(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this registration.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_content_manager(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this registration.")
        instance.delete()

    @action(detail=True, methods=["get"])
    def confirmation(self, request, pk=None):
        registration = self.get_object()
        profile = self.get_profile()

        if not is_content_manager(profile) and registration.profile_id != profile.id:
            raise PermissionDenied("Cannot view this registration confirmation.")

        registration.ensure_checkin_artifacts()
        registration.save(update_fields=["confirmation_code", "qr_token", "updated_at"])

        return Response(
            {
                "registration": self.get_serializer(registration).data,
                "event": EventSerializer(
                    registration.event,
                    context=self.get_serializer_context(),
                ).data,
                "confirmation_code": registration.confirmation_code,
                "qr_token": str(registration.qr_token),
                "checked_in_at": registration.checked_in_at,
            }
        )

    @action(detail=False, methods=["post"], url_path="check-in")
    def check_in(self, request):
        profile = self.get_profile()
        if not is_content_manager(profile):
            raise PermissionDenied("Cannot check in attendees.")

        registration_id = request.data.get("registration_id")
        event_id = request.data.get("event")
        confirmation_code = str(request.data.get("confirmation_code") or "").strip().upper()
        qr_token = str(request.data.get("qr_token") or "").strip()
        notes = str(request.data.get("notes") or "").strip()

        queryset = EventRegistration.objects.select_related("event", "profile__user")
        if registration_id:
            queryset = queryset.filter(id=registration_id)
        elif confirmation_code:
            queryset = queryset.filter(confirmation_code=confirmation_code)
        elif qr_token:
            try:
                parsed_token = uuid.UUID(qr_token)
            except ValueError:
                raise ValidationError({"error": "Invalid QR token format."})
            queryset = queryset.filter(qr_token=parsed_token)
        else:
            raise ValidationError(
                {"error": "Provide registration_id, confirmation_code, or qr_token."}
            )

        if event_id:
            queryset = queryset.filter(event_id=event_id)

        registration = queryset.first()
        if not registration:
            raise ValidationError({"error": "Registration not found."})

        if registration.status == EventRegistration.Status.CANCELED:
            raise ValidationError({"error": "This registration is canceled."})
        if registration.event.status in {Event.Status.DRAFT, Event.Status.CANCELED}:
            raise ValidationError({"error": "This event is not open for check-in."})

        if registration.status == EventRegistration.Status.ATTENDED and registration.checked_in_at:
            payload = self.get_serializer(registration).data
            payload["message"] = "Attendee is already checked in."
            return Response(payload, status=status.HTTP_200_OK)

        method_raw = str(request.data.get("method") or "").strip().lower()
        if method_raw in EventCheckIn.Method.values:
            method = method_raw
        elif qr_token:
            method = EventCheckIn.Method.QR
        elif confirmation_code:
            method = EventCheckIn.Method.CONFIRMATION
        else:
            method = EventCheckIn.Method.MANUAL

        checked_in_at = timezone.now()
        registration.status = EventRegistration.Status.ATTENDED
        registration.checked_in_at = checked_in_at
        registration.save(update_fields=["status", "checked_in_at", "updated_at"])

        checkin = EventCheckIn.objects.create(
            event=registration.event,
            registration=registration,
            checked_in_profile=profile,
            method=method,
            notes=notes,
        )

        payload = self.get_serializer(registration).data
        payload["message"] = "Attendee checked in successfully."
        payload["checkin"] = EventCheckInSerializer(
            checkin,
            context=self.get_serializer_context(),
        ).data
        return Response(payload, status=status.HTTP_200_OK)


class NotificationViewSet(ApprovedModelViewSet):
    serializer_class = NotificationSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Notification.objects.none()
        return Notification.objects.filter(profile=profile).order_by("-created_at")

    def perform_update(self, serializer):
        profile = self.get_profile()
        if serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this notification.")
        serializer.save()
