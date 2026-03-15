from django.utils import timezone
from django.db.models import Q
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

from api.permissions import IsApprovedProfile, IsStaffOrAdminOrModerator
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator, is_content_manager

from .models import NewsComment, NewsLike, NewsPost
from .serializers import NewsCommentSerializer, NewsLikeSerializer, NewsPostSerializer


class NewsPostViewSet(ApprovedModelViewSet):
    serializer_class = NewsPostSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = NewsPost.objects.select_related("author__user").prefetch_related(
            "likes", "comments"
        )
        if not is_content_manager(profile):
            queryset = queryset.filter(status=NewsPost.Status.PUBLISHED)

        posting_style = self.request.query_params.get("posting_style", "").strip()
        if posting_style in NewsPost.PostingStyle.values:
            queryset = queryset.filter(posting_style=posting_style)

        query = self.request.query_params.get("q", "").strip()
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query) | Q(body__icontains=query)
            )

        return queryset.order_by("-published_at", "-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [
                IsAuthenticated(),
                IsApprovedProfile(),
                IsStaffOrAdminOrModerator(),
            ]
        return super().get_permissions()

    def perform_create(self, serializer):
        profile = self.get_profile()
        published_at = None
        status_value = serializer.validated_data.get("status")
        if status_value == NewsPost.Status.PUBLISHED:
            published_at = timezone.now()
        serializer.save(author=profile, published_at=published_at)

    def perform_update(self, serializer):
        published_at = serializer.instance.published_at
        status_value = serializer.validated_data.get("status")
        if status_value == NewsPost.Status.PUBLISHED and not published_at:
            published_at = timezone.now()
        serializer.save(published_at=published_at)


class NewsCommentViewSet(ApprovedModelViewSet):
    serializer_class = NewsCommentSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        queryset = NewsComment.objects.select_related("author__user", "post")
        profile = self.get_profile()
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(post__status=NewsPost.Status.PUBLISHED)
        post_id = self.request.query_params.get("post")
        if post_id:
            queryset = queryset.filter(post_id=post_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        post = serializer.validated_data.get("post")
        if post and post.status != NewsPost.Status.PUBLISHED and not is_admin_or_moderator(
            profile
        ):
            raise PermissionDenied("Cannot comment on unpublished posts.")
        serializer.save(author=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if serializer.instance.author != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Cannot update this comment.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.author != profile and not is_admin_or_moderator(profile):
            raise PermissionDenied("Cannot delete this comment.")
        instance.delete()


class NewsLikeViewSet(ApprovedModelViewSet):
    serializer_class = NewsLikeSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return NewsLike.objects.none()
        queryset = NewsLike.objects.select_related("post").filter(profile=profile)
        post_id = self.request.query_params.get("post")
        if post_id:
            queryset = queryset.filter(post_id=post_id)
        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)
