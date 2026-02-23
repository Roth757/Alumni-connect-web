from django.db.models import Q
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from connections.models import Connection, ConnectionRequest
from events.models import Notification
from users.models import Profile, ensure_superuser_profile

from .permissions import IsApprovedProfile


def is_admin_or_moderator(profile):
    return profile and (
        profile.user.is_superuser
        or profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}
    )


def is_content_manager(profile):
    return profile and (
        profile.user.is_superuser
        or profile.role
        in {
            Profile.Role.STAFF,
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }
    )


def is_connected(profile, other):
    if not profile or not other:
        return False
    if profile.id == other.id:
        return True
    profile_a_id = min(profile.id, other.id)
    profile_b_id = max(profile.id, other.id)
    has_active_connection = Connection.objects.filter(
        profile_a_id=profile_a_id, profile_b_id=profile_b_id, is_active=True
    ).exists()
    if has_active_connection:
        return True
    return ConnectionRequest.objects.filter(
        Q(from_profile=profile, to_profile=other)
        | Q(from_profile=other, to_profile=profile),
        status=ConnectionRequest.Status.ACCEPTED,
    ).exists()


def notify_event_change(event, notification_type):
    title = (
        f"New event: {event.title}"
        if notification_type == Notification.Type.EVENT_CREATED
        else f"Event updated: {event.title}"
    )
    body = event.description or "View the event details for more information."
    profiles = Profile.objects.filter(
        approval_status=Profile.ApprovalStatus.APPROVED
    ).exclude(id=event.created_by_id)
    notifications = [
        Notification(
            profile=profile,
            event=event,
            type=notification_type,
            title=title,
            body=body,
        )
        for profile in profiles
    ]
    Notification.objects.bulk_create(notifications)


class ApprovedModelViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsApprovedProfile]

    def get_profile(self):
        return ensure_superuser_profile(self.request.user)
