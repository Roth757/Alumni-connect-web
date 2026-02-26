from django.db.models import Case, CharField, IntegerField, Q, Value, When
from django.db.models.functions import Coalesce, Concat, Lower, Replace, Trim
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator
from connections.models import Connection, ConnectionRequest
from messaging.models import ProfileBlock

from .models import Profile
from .serializers import ProfileAdminSerializer, ProfileSerializer


NAME_PREFIX_MIN_LENGTH = 3
NAME_PUNCTUATION = (".", ",", "-", "_", "'", '"')
NAME_SPACE_COLLAPSE_PASSES = 6
VERIFIED_PAGE_DEFAULT = 1
VERIFIED_PAGE_SIZE_DEFAULT = 10
VERIFIED_PAGE_SIZE_MIN = 5
VERIFIED_PAGE_SIZE_MAX = 50


def normalize_name_search_query(value):
    normalized = str(value or "").lower()
    for character in NAME_PUNCTUATION:
        normalized = normalized.replace(character, " ")
    return " ".join(normalized.split())


def normalize_name_expression(expression):
    normalized = Lower(expression)
    for character in NAME_PUNCTUATION:
        normalized = Replace(normalized, Value(character), Value(" "))
    for _ in range(NAME_SPACE_COLLAPSE_PASSES):
        normalized = Replace(normalized, Value("  "), Value(" "))
    return Trim(normalized)


def build_token_exact_q(field_name, token):
    return (
        Q(**{field_name: token})
        | Q(**{f"{field_name}__startswith": f"{token} "})
        | Q(**{f"{field_name}__endswith": f" {token}"})
        | Q(**{f"{field_name}__contains": f" {token} "})
    )


def build_token_prefix_q(field_name, token):
    return Q(**{f"{field_name}__startswith": token}) | Q(
        **{f"{field_name}__contains": f" {token}"}
    )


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

    def _filter_by_name(self, queryset, raw_name):
        normalized_query = normalize_name_search_query(raw_name)
        if not normalized_query:
            return queryset

        query_tokens = [token for token in normalized_query.split(" ") if token]
        if not query_tokens:
            return queryset

        queryset = queryset.annotate(
            full_name_normalized=normalize_name_expression(
                Concat(
                    Coalesce("user__first_name", Value("")),
                    Value(" "),
                    Coalesce("user__last_name", Value("")),
                    output_field=CharField(),
                )
            )
        )

        exact_full_name_q = Q(full_name_normalized=normalized_query)
        all_tokens_exact_q = Q()
        all_tokens_prefix_q = Q()
        for token in query_tokens:
            token_exact_q = build_token_exact_q("full_name_normalized", token)
            all_tokens_exact_q &= token_exact_q

            token_prefix_q = token_exact_q
            if len(token) >= NAME_PREFIX_MIN_LENGTH:
                token_prefix_q = token_prefix_q | build_token_prefix_q(
                    "full_name_normalized", token
                )
            all_tokens_prefix_q &= token_prefix_q

        name_match_q = exact_full_name_q | all_tokens_exact_q | all_tokens_prefix_q
        return (
            queryset.filter(name_match_q)
            .annotate(
                name_match_rank=Case(
                    When(exact_full_name_q, then=Value(0)),
                    When(all_tokens_exact_q, then=Value(1)),
                    When(all_tokens_prefix_q, then=Value(2)),
                    default=Value(3),
                    output_field=IntegerField(),
                )
            )
            .order_by("name_match_rank", "user__last_name", "user__first_name", "id")
        )

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return Profile.objects.none()
        queryset = self._base_queryset(profile)

        name = self.request.query_params.get("name")
        if name:
            queryset = self._filter_by_name(queryset, name)

        program = str(self.request.query_params.get("program") or "").strip()
        if program:
            queryset = queryset.filter(program__iexact=program)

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

    def _direct_connection_ids(self, profile):
        if not profile:
            return set()

        connected_ids = set()

        accepted_request_rows = ConnectionRequest.objects.filter(
            Q(from_profile=profile) | Q(to_profile=profile),
            status=ConnectionRequest.Status.ACCEPTED,
        ).values_list("from_profile_id", "to_profile_id")
        for from_profile_id, to_profile_id in accepted_request_rows:
            if from_profile_id == profile.id:
                connected_ids.add(to_profile_id)
            elif to_profile_id == profile.id:
                connected_ids.add(from_profile_id)

        active_connection_rows = Connection.objects.filter(
            Q(profile_a=profile) | Q(profile_b=profile),
            is_active=True,
        ).values_list("profile_a_id", "profile_b_id")
        for profile_a_id, profile_b_id in active_connection_rows:
            if profile_a_id == profile.id:
                connected_ids.add(profile_b_id)
            elif profile_b_id == profile.id:
                connected_ids.add(profile_a_id)

        connected_ids.discard(profile.id)
        return connected_ids

    def _mutual_friend_counts(self, viewer_connection_ids, candidate_ids):
        if not viewer_connection_ids or not candidate_ids:
            return {}

        viewer_connection_ids = set(viewer_connection_ids)
        candidate_ids = set(candidate_ids)
        viewer_connection_id_list = list(viewer_connection_ids)
        candidate_id_list = list(candidate_ids)

        mutual_friend_counts = {}
        seen_candidate_mutual_pairs = set()

        def record_pair(left_profile_id, right_profile_id):
            if (
                left_profile_id in viewer_connection_ids
                and right_profile_id in candidate_ids
            ):
                mutual_id = left_profile_id
                candidate_id = right_profile_id
            elif (
                right_profile_id in viewer_connection_ids
                and left_profile_id in candidate_ids
            ):
                mutual_id = right_profile_id
                candidate_id = left_profile_id
            else:
                return

            pair_key = (candidate_id, mutual_id)
            if pair_key in seen_candidate_mutual_pairs:
                return
            seen_candidate_mutual_pairs.add(pair_key)
            mutual_friend_counts[candidate_id] = (
                mutual_friend_counts.get(candidate_id, 0) + 1
            )

        active_connection_rows = Connection.objects.filter(
            is_active=True,
        ).filter(
            Q(
                profile_a_id__in=viewer_connection_id_list,
                profile_b_id__in=candidate_id_list,
            )
            | Q(
                profile_a_id__in=candidate_id_list,
                profile_b_id__in=viewer_connection_id_list,
            )
        ).values_list("profile_a_id", "profile_b_id")
        for profile_a_id, profile_b_id in active_connection_rows:
            record_pair(profile_a_id, profile_b_id)

        accepted_request_rows = ConnectionRequest.objects.filter(
            status=ConnectionRequest.Status.ACCEPTED,
        ).filter(
            Q(
                from_profile_id__in=viewer_connection_id_list,
                to_profile_id__in=candidate_id_list,
            )
            | Q(
                from_profile_id__in=candidate_id_list,
                to_profile_id__in=viewer_connection_id_list,
            )
        ).values_list("from_profile_id", "to_profile_id")
        for from_profile_id, to_profile_id in accepted_request_rows:
            record_pair(from_profile_id, to_profile_id)

        return mutual_friend_counts

    def _parse_suggestion_limit(self):
        raw_limit = self.request.query_params.get("limit")
        if not raw_limit:
            return 10
        try:
            limit = int(raw_limit)
        except (TypeError, ValueError):
            return 10
        return max(1, min(limit, 50))

    def _parse_verified_page(self):
        raw_page = self.request.query_params.get("page", VERIFIED_PAGE_DEFAULT)
        try:
            page = int(str(raw_page).strip())
        except (TypeError, ValueError):
            return VERIFIED_PAGE_DEFAULT
        return max(page, VERIFIED_PAGE_DEFAULT)

    def _parse_verified_page_size(self):
        raw_page_size = self.request.query_params.get("page_size")
        if raw_page_size is None:
            return VERIFIED_PAGE_SIZE_DEFAULT
        try:
            page_size = int(str(raw_page_size).strip())
        except (TypeError, ValueError):
            return VERIFIED_PAGE_SIZE_DEFAULT
        return max(VERIFIED_PAGE_SIZE_MIN, min(page_size, VERIFIED_PAGE_SIZE_MAX))

    def _apply_verified_filters(self, queryset):
        name = self.request.query_params.get("name")
        if name:
            queryset = self._filter_by_name(queryset, name)

        program = self.request.query_params.get("program")
        if program:
            queryset = queryset.filter(program__icontains=program)

        occupation = self.request.query_params.get("occupation")
        if occupation:
            queryset = queryset.filter(current_occupation__icontains=occupation)

        raw_year = self.request.query_params.get("year")
        if raw_year is None:
            raw_year = self.request.query_params.get("graduation_year")
        if raw_year:
            try:
                parsed_year = int(str(raw_year).strip())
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

    def _connected_profile_ids_for_page(self, profile, page_profiles):
        if not profile or not page_profiles:
            return set()

        page_profile_ids = [
            page_profile.id
            for page_profile in page_profiles
            if page_profile.id != profile.id
        ]
        if not page_profile_ids:
            return set()

        connected_rows = ConnectionRequest.objects.filter(
            Q(from_profile=profile, to_profile_id__in=page_profile_ids)
            | Q(from_profile_id__in=page_profile_ids, to_profile=profile),
            status=ConnectionRequest.Status.ACCEPTED,
        ).values_list("from_profile_id", "to_profile_id")

        connected_profile_ids = set()
        for from_profile_id, to_profile_id in connected_rows:
            if from_profile_id == profile.id:
                connected_profile_ids.add(to_profile_id)
            elif to_profile_id == profile.id:
                connected_profile_ids.add(from_profile_id)
        return connected_profile_ids

    @action(detail=False, methods=["get"], url_path="verified")
    def verified(self, request):
        profile = self.get_profile()
        if not profile:
            return Response(
                {
                    "results": [],
                    "pagination": {
                        "page": VERIFIED_PAGE_DEFAULT,
                        "page_size": VERIFIED_PAGE_SIZE_DEFAULT,
                        "total": 0,
                        "total_pages": 1,
                        "has_next": False,
                        "has_prev": False,
                    },
                }
            )

        queryset = (
            Profile.objects.select_related("user")
            .filter(approval_status=Profile.ApprovalStatus.APPROVED)
            .exclude(directory_visibility=Profile.DirectoryVisibility.PRIVATE)
            .order_by("user__last_name", "user__first_name", "id")
        )
        queryset = self._apply_verified_filters(queryset)

        page = self._parse_verified_page()
        page_size = self._parse_verified_page_size()
        total = queryset.count()
        total_pages = max((total + page_size - 1) // page_size, 1)

        start = (page - 1) * page_size
        end = start + page_size
        page_profiles = list(queryset[start:end])

        serializer_context = self.get_serializer_context()
        serializer_context["connected_profile_ids"] = (
            self._connected_profile_ids_for_page(profile, page_profiles)
        )
        serializer = self.get_serializer(
            page_profiles, many=True, context=serializer_context
        )

        return Response(
            {
                "results": serializer.data,
                "pagination": {
                    "page": page,
                    "page_size": page_size,
                    "total": total,
                    "total_pages": total_pages,
                    "has_next": end < total,
                    "has_prev": page > 1 and total > 0,
                },
            }
        )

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
        base_score = same_program_score + same_batch_score + occupation_score
        annotated_queryset = queryset.annotate(base_suggestion_score=base_score)

        viewer_connection_ids = self._direct_connection_ids(profile)
        if not viewer_connection_ids:
            suggestions = list(
                annotated_queryset.order_by(
                    "-base_suggestion_score",
                    "user__last_name",
                    "user__first_name",
                    "id",
                )[:limit]
            )
        else:
            candidates = list(annotated_queryset)
            mutual_friend_counts = self._mutual_friend_counts(
                viewer_connection_ids=viewer_connection_ids,
                candidate_ids=[candidate.id for candidate in candidates],
            )
            for candidate in candidates:
                candidate.suggestion_score = (
                    int(candidate.base_suggestion_score or 0)
                    + mutual_friend_counts.get(candidate.id, 0)
                )

            suggestions = sorted(
                candidates,
                key=lambda candidate: (
                    -int(getattr(candidate, "suggestion_score", 0)),
                    candidate.user.last_name or "",
                    candidate.user.first_name or "",
                    candidate.id,
                ),
            )[:limit]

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
