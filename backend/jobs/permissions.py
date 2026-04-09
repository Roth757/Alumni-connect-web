from __future__ import annotations

from rest_framework.permissions import BasePermission

from users.models import Profile


def is_authorized_personnel(profile: Profile | None) -> bool:
    if not profile:
        return False
    if profile.user.is_superuser or profile.user.is_staff:
        return True
    if profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}:
        return True
    return profile.user.groups.filter(name__iexact="moderator").exists()


def can_delete_any_job(profile: Profile | None) -> bool:
    if not profile:
        return False
    if profile.user.is_superuser or profile.user.is_staff:
        return True
    return profile.role == Profile.Role.ADMIN


def can_post_jobs(profile: Profile | None) -> bool:
    if not profile:
        return False
    return profile.role in {
        Profile.Role.ALUMNI,
        Profile.Role.STAFF,
        Profile.Role.ADMIN,
        Profile.Role.MODERATOR,
    } or profile.user.is_staff


class IsAuthorizedPersonnel(BasePermission):
    message = "Authorized personnel access required."

    def has_permission(self, request, view):
        profile = getattr(request.user, "profile", None)
        return is_authorized_personnel(profile)
