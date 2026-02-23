from rest_framework.permissions import BasePermission

from users.models import Profile


class IsApprovedProfile(BasePermission):
    message = "Account pending approval."

    def has_permission(self, request, view):
        if request.user and request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        if not profile:
            return False
        return profile.approval_status == Profile.ApprovalStatus.APPROVED


class HasRole(BasePermission):
    message = "Insufficient role permissions."

    def has_permission(self, request, view):
        if request.user and request.user.is_superuser:
            return True
        required_roles = getattr(view, "required_roles", None)
        if not required_roles:
            return True
        profile = getattr(request.user, "profile", None)
        if not profile:
            return False
        return profile.role in required_roles


class IsAdminOrModerator(BasePermission):
    message = "Admin or moderator access required."

    def has_permission(self, request, view):
        if request.user and request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        if not profile:
            return False
        return profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}


class IsStaffOrAdminOrModerator(BasePermission):
    message = "Staff, admin, or moderator access required."

    def has_permission(self, request, view):
        if request.user and request.user.is_superuser:
            return True
        profile = getattr(request.user, "profile", None)
        if not profile:
            return False
        return profile.role in {
            Profile.Role.STAFF,
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }
