from django.db.models import Q
from rest_framework.permissions import IsAuthenticated

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator

from .models import Profile
from .serializers import ProfileAdminSerializer, ProfileSerializer


class ProfileViewSet(ApprovedModelViewSet):
    serializer_class = ProfileSerializer
    http_method_names = ["get", "patch"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Profile.objects.none()
        queryset = Profile.objects.select_related("user").order_by(
            "user__last_name", "user__first_name"
        )
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(
                approval_status=Profile.ApprovalStatus.APPROVED
            ).exclude(directory_visibility=Profile.DirectoryVisibility.PRIVATE)
        else:
            approval_status = self.request.query_params.get("approval_status")
            if approval_status in Profile.ApprovalStatus.values:
                queryset = queryset.filter(approval_status=approval_status)
        query = self.request.query_params.get("q")
        if query:
            filters = (
                Q(user__username__icontains=query)
                | Q(user__first_name__icontains=query)
                | Q(user__last_name__icontains=query)
                | Q(program__icontains=query)
                | Q(current_occupation__icontains=query)
            )
            if query.strip().isdigit():
                filters = filters | Q(graduation_year=int(query.strip()))
            queryset = queryset.filter(filters)
        return queryset

    def get_permissions(self):
        if self.action in {"partial_update"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()

    def get_serializer_class(self):
        if self.action in {"partial_update"} and is_admin_or_moderator(
            self.get_profile()
        ):
            return ProfileAdminSerializer
        return self.serializer_class
