from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator

from .models import CsrDonation, CsrInitiative, CsrVolunteerSignup
from .serializers import (
    CsrDonationSerializer,
    CsrInitiativeSerializer,
    CsrVolunteerSignupSerializer,
)


class CsrInitiativeViewSet(ApprovedModelViewSet):
    serializer_class = CsrInitiativeSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrInitiative.objects.select_related(
            "created_by__user"
        ).prefetch_related("donations", "volunteer_signups")
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(status=CsrInitiative.Status.ACTIVE)
        return queryset.order_by("-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(created_by=profile)


class CsrDonationViewSet(ApprovedModelViewSet):
    serializer_class = CsrDonationSerializer
    http_method_names = ["get", "post", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrDonation.objects.select_related(
            "initiative", "donor__user"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(donor=profile)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        initiative = serializer.validated_data.get("initiative")
        if not initiative:
            raise ValidationError("Initiative is required.")
        if initiative.status != CsrInitiative.Status.ACTIVE:
            raise PermissionDenied("Initiative is not active.")
        serializer.save(donor=profile)


class CsrVolunteerSignupViewSet(ApprovedModelViewSet):
    serializer_class = CsrVolunteerSignupSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = CsrVolunteerSignup.objects.select_related(
            "initiative", "volunteer__user"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(volunteer=profile)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        initiative = serializer.validated_data.get("initiative")
        if not initiative:
            raise ValidationError("Initiative is required.")
        if initiative.status != CsrInitiative.Status.ACTIVE:
            raise PermissionDenied("Initiative is not active.")
        serializer.save(volunteer=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.volunteer != profile:
            raise PermissionDenied("Cannot delete this signup.")
        instance.delete()
