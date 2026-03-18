from rest_framework.permissions import BasePermission

from messaging.models import ModerationAssignment
from users.models import Profile, ensure_superuser_profile


ADMIN_ROLES = {Profile.Role.ADMIN}
MODERATION_ROLES = {Profile.Role.MODERATOR}


def get_request_profile(request):
    user = getattr(request, "user", None)
    if not user or not user.is_authenticated:
        return None
    return ensure_superuser_profile(user)


def is_super_admin(profile):
    return bool(profile and profile.user and profile.user.is_superuser)


def is_admin(profile):
    if not profile:
        return False
    if is_super_admin(profile):
        return True
    return profile.role in ADMIN_ROLES


def is_content_moderator(profile):
    if not profile:
        return False
    if is_admin(profile):
        return True
    if profile.role in MODERATION_ROLES:
        return True
    return ModerationAssignment.objects.filter(
        moderator=profile,
        is_active=True,
    ).exists()


class IsAdminPanelUser(BasePermission):
    message = "Admin panel access is restricted."

    def has_permission(self, request, view):
        profile = get_request_profile(request)
        return bool(profile and (is_admin(profile) or is_content_moderator(profile)))


class IsAdminOnly(BasePermission):
    message = "Admin access required."

    def has_permission(self, request, view):
        profile = get_request_profile(request)
        return bool(profile and is_admin(profile))
