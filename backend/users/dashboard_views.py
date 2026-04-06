from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile

from .activity import record_activity
from .dashboard_serializers import UserSettingsSerializer
from .dashboard_services import (
    build_activity_log,
    build_dashboard_summary,
    get_or_create_user_settings,
)
from .models import UserActivityLog, ensure_superuser_profile


def _get_profile(request):
    return ensure_superuser_profile(request.user)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def dashboard_summary(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )
    return Response(build_dashboard_summary(profile))


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def dashboard_activity(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    page = request.query_params.get("page", 1)
    page_size = request.query_params.get("page_size")
    payload = build_activity_log(profile, page=page, page_size=page_size)
    return Response(payload)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def account_settings(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    settings_obj = get_or_create_user_settings(request.user, profile)
    if request.method == "GET":
        serializer = UserSettingsSerializer(settings_obj)
        return Response(serializer.data)

    serializer = UserSettingsSerializer(
        settings_obj,
        data=request.data,
        partial=True,
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    record_activity(
        user=request.user,
        activity_type=UserActivityLog.ActivityType.SETTINGS_UPDATED,
        description="Updated account settings.",
    )
    return Response(serializer.data)
