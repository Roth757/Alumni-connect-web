from django.db import IntegrityError
from rest_framework import status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsAdminOrModerator, IsApprovedProfile, IsStaffOrAdminOrModerator
from api.viewsets_base import (
    ApprovedModelViewSet,
    is_admin_or_moderator,
    is_content_manager,
    notify_event_change,
)

from .models import Event, EventRegistration, Notification
from .serializers import EventRegistrationSerializer, EventSerializer, NotificationSerializer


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
        return queryset.order_by("start_at")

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

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = self.get_profile()
        event = serializer.validated_data.get("event")
        if not event:
            raise ValidationError({"error": "Event is required."})

        existing = EventRegistration.objects.filter(event=event, profile=profile).first()
        if existing:
            if existing.status == EventRegistration.Status.CANCELED:
                existing.status = EventRegistration.Status.REGISTERED
                existing.save(update_fields=["status", "updated_at"])
                return Response(
                    self.get_serializer(existing).data,
                    status=status.HTTP_200_OK,
                )
            raise ValidationError({"error": "You are already registered for this event."})

        try:
            serializer.save(profile=profile)
        except IntegrityError:
            raise ValidationError({"error": "You are already registered for this event."})

        headers = self.get_success_headers(serializer.data)
        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )

    def get_queryset(self):
        profile = self.get_profile()
        queryset = EventRegistration.objects.select_related(
            "event", "profile__user"
        )
        if not is_admin_or_moderator(profile):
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
        if not is_admin_or_moderator(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this registration.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this registration.")
        instance.delete()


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
