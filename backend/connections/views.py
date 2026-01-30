from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet
from users.models import Profile

from .models import ConnectionRequest
from .serializers import ConnectionRequestSerializer


class ConnectionRequestViewSet(ApprovedModelViewSet):
    serializer_class = ConnectionRequestSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return ConnectionRequest.objects.none()
        return (
            ConnectionRequest.objects.select_related(
                "from_profile__user", "to_profile__user"
            )
            .filter(Q(from_profile=profile) | Q(to_profile=profile))
            .order_by("-created_at")
        )

    def perform_create(self, serializer):
        profile = self.get_profile()
        to_profile = serializer.validated_data.get("to_profile")
        if not to_profile:
            raise ValidationError("Recipient profile is required.")
        if to_profile == profile:
            raise ValidationError("Cannot connect with yourself.")
        serializer.save(from_profile=profile)

    def partial_update(self, request, *args, **kwargs):
        instance = self.get_object()
        profile = self.get_profile()
        next_status = request.data.get("status")
        if not next_status:
            raise ValidationError({"status": "Status is required."})
        allowed = {
            ConnectionRequest.Status.ACCEPTED,
            ConnectionRequest.Status.DECLINED,
            ConnectionRequest.Status.CANCELED,
        }
        if next_status not in allowed:
            raise ValidationError({"status": "Invalid status update."})
        if next_status == ConnectionRequest.Status.CANCELED:
            if instance.from_profile != profile:
                raise PermissionDenied("Only the requester can cancel.")
        elif instance.to_profile != profile:
            raise PermissionDenied("Only the recipient can update status.")
        serializer = self.get_serializer(instance, data={"status": next_status}, partial=True)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response(serializer.data)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.from_profile != profile and instance.to_profile != profile:
            raise PermissionDenied("Not allowed to delete this request.")
        instance.delete()


def _get_profile(request):
    return getattr(request.user, "profile", None)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def connection_status(request, profile_id):
    viewer_profile = _get_profile(request)
    if not viewer_profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if viewer_profile.id == profile_id:
        return Response({"status": "self"})

    target = Profile.objects.filter(id=profile_id).first()
    if not target:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    connection = ConnectionRequest.objects.filter(
        Q(from_profile=viewer_profile, to_profile=target)
        | Q(from_profile=target, to_profile=viewer_profile)
    ).order_by("-created_at").first()

    if not connection:
        return Response({"status": "none"})

    direction = "outgoing" if connection.from_profile_id == viewer_profile.id else "incoming"
    return Response(
        {
            "status": connection.status,
            "direction": direction,
            "request_id": connection.id,
        }
    )
