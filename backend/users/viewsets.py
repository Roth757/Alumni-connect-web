from django.db.models import Case, IntegerField, Q, Value, When
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator
from connections.models import Connection, ConnectionRequest
from messaging.models import ProfileBlock

from .models import Profile
from .serializers import ProfileAdminSerializer, ProfileSerializer


class ProfileViewSet(ApprovedModelViewSet):
    serializer_class = ProfileSerializer
    http_method_names = ["get", "patch"]

    def _base_queryset(self, profile):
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
        return queryset

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Profile.objects.none()
        queryset = self._base_queryset(profile)

        name = self.request.query_params.get("name")
        if name:
            queryset = queryset.filter(
                Q(user__username__icontains=name)
                | Q(user__first_name__icontains=name)
                | Q(user__last_name__icontains=name)
            )

        program = self.request.query_params.get("program")
        if program:
            queryset = queryset.filter(program__icontains=program)

        occupation = self.request.query_params.get("occupation")
        if occupation:
            queryset = queryset.filter(current_occupation__icontains=occupation)

        graduation_year = self.request.query_params.get("graduation_year")
        if graduation_year:
            try:
                parsed_year = int(str(graduation_year).strip())
            except (TypeError, ValueError):
                return queryset.none()
            queryset = queryset.filter(graduation_year=parsed_year)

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

    def _build_excluded_ids(self, profile):
        excluded_ids = {profile.id}
        relationship_rows = ConnectionRequest.objects.filter(
            Q(from_profile=profile) | Q(to_profile=profile),
            status__in=[
                ConnectionRequest.Status.ACCEPTED,
                ConnectionRequest.Status.PENDING,
            ],
        ).values_list("from_profile_id", "to_profile_id")
        for from_profile_id, to_profile_id in relationship_rows:
            excluded_ids.add(from_profile_id)
            excluded_ids.add(to_profile_id)

        active_connection_rows = Connection.objects.filter(
            Q(profile_a=profile) | Q(profile_b=profile),
            is_active=True,
        ).values_list("profile_a_id", "profile_b_id")
        for profile_a_id, profile_b_id in active_connection_rows:
            excluded_ids.add(profile_a_id)
            excluded_ids.add(profile_b_id)

        blocked_rows = ProfileBlock.objects.filter(
            Q(blocker=profile) | Q(blocked=profile),
            is_active=True,
        ).values_list("blocker_id", "blocked_id")
        for blocker_id, blocked_id in blocked_rows:
            excluded_ids.add(blocker_id)
            excluded_ids.add(blocked_id)

        return excluded_ids

    def _parse_suggestion_limit(self):
        raw_limit = self.request.query_params.get("limit")
        if not raw_limit:
            return 10
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return 10
        return max(1, min(limit, 50))

    @action(detail=False, methods=["get"], url_path="suggestions")
    def suggestions(self, request):
        profile = self.get_profile()
        if not profile:
            return Response([])

        excluded_ids = self._build_excluded_ids(profile)
        queryset = self._base_queryset(profile).exclude(id__in=excluded_ids)

        same_program_score = Value(0, output_field=IntegerField())
        if profile.program:
            same_program_score = Case(
                When(program__iexact=profile.program, then=Value(3)),
                default=Value(0),
                output_field=IntegerField(),
            )

        same_batch_score = Value(0, output_field=IntegerField())
        if profile.graduation_year:
            same_batch_score = Case(
                When(graduation_year=profile.graduation_year, then=Value(2)),
                default=Value(0),
                output_field=IntegerField(),
            )

        occupation_score = Case(
            When(~Q(current_occupation=""), then=Value(1)),
            default=Value(0),
            output_field=IntegerField(),
        )

        limit = self._parse_suggestion_limit()
        suggestions = list(
            queryset.annotate(
                suggestion_score=same_program_score
                + same_batch_score
                + occupation_score
            ).order_by("-suggestion_score", "user__last_name", "user__first_name", "id")[
                :limit
            ]
        )

        serializer = self.get_serializer(suggestions, many=True)
        return Response(serializer.data)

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
