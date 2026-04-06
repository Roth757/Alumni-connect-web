from datetime import timedelta
from io import BytesIO

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile
from api.sanitizers import json_size, sanitize_plain_text, sanitize_rich_text, sanitize_url
from connections.models import ConnectionRequest
from users.models import Profile

from .media_storage import (
    MediaStorageError,
    build_post_media_key,
    canonical_media_key,
    get_post_media_storage,
    key_belongs_to_profile,
)
from .models import HiddenPost, Post, PostComment, PostLike, PostMedia, PostReport
from .serializers import (
    ArticleDraftSerializer,
    PostCommentInputSerializer,
    PostCommentSerializer,
    PostCreateSerializer,
    PostReportInputSerializer,
    PostReportSerializer,
    PostSerializer,
    PostUpdateSerializer,
)


MAX_ARTICLE_CONTENT_SIZE = 200_000
MAX_MEDIA_ITEMS = 6
MAX_UPLOAD_BYTES = getattr(settings, "POST_MEDIA_MAX_BYTES", 15 * 1024 * 1024)
IMAGE_UPLOAD_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
}
VIDEO_UPLOAD_TYPES = {"video/mp4", "video/webm"}
ALLOWED_UPLOAD_TYPES = IMAGE_UPLOAD_TYPES | VIDEO_UPLOAD_TYPES


def is_admin_or_moderator(profile):
    return profile and profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}


def _get_profile(request):
    return getattr(request.user, "profile", None)


def _visibility_filter(profile):
    base = Q(visibility=Post.Visibility.PUBLIC) | Q(visibility=Post.Visibility.ALUMNI)
    if profile:
        base = base | Q(author=profile)
    return base


def _can_view_post(post, profile):
    is_admin = is_admin_or_moderator(profile)
    return post.status == Post.Status.PUBLISHED and (
        post.visibility != Post.Visibility.PRIVATE
        or post.author_id == profile.id
        or is_admin
    )


def _is_connected(viewer_profile, target_profile):
    if not viewer_profile or not target_profile:
        return False
    if viewer_profile.id == target_profile.id:
        return True
    return ConnectionRequest.objects.filter(
        Q(from_profile=viewer_profile, to_profile=target_profile)
        | Q(from_profile=target_profile, to_profile=viewer_profile),
        status=ConnectionRequest.Status.ACCEPTED,
    ).exists()


def _serialize_post(post, request):
    return PostSerializer(post, context={"request": request}).data


def _sanitize_article_payload(data):
    title = sanitize_plain_text(data.get("article_title"))
    cover = sanitize_url(data.get("cover_image_url"))
    content = data.get("article_content")
    cleaned_content = sanitize_rich_text(content) if content is not None else None
    return title, cleaned_content, cover


class MediaValidationError(ValueError):
    pass


def _prepare_media_items_for_post(media_items, profile):
    if not media_items:
        return []

    storage = get_post_media_storage()
    prepared = []

    for item in media_items:
        media_type = item.get("type")
        media_key = canonical_media_key(item.get("media_key"))
        mime_type = (item.get("mime_type") or "").strip().lower()
        file_size = item.get("file_size")
        width = item.get("width")
        height = item.get("height")

        if not key_belongs_to_profile(media_key, profile.id):
            raise MediaValidationError("Invalid media key for current profile.")
        if mime_type and mime_type not in ALLOWED_UPLOAD_TYPES:
            raise MediaValidationError("Unsupported media type.")
        if media_type == PostMedia.MediaType.IMAGE and mime_type and not mime_type.startswith(
            "image/"
        ):
            raise MediaValidationError("Image media must use an image MIME type.")
        if media_type == PostMedia.MediaType.VIDEO and mime_type and not mime_type.startswith(
            "video/"
        ):
            raise MediaValidationError("Video media must use a video MIME type.")
        if file_size and file_size > MAX_UPLOAD_BYTES:
            raise MediaValidationError("Media file exceeds upload limit.")

        prepared.append(
            {
                "type": media_type,
                "media_key": media_key,
                "url": storage.build_public_url(media_key),
                "mime_type": mime_type,
                "file_size": file_size,
                "width": width,
                "height": height,
            }
        )
    return prepared


def _extract_image_dimensions(upload_bytes):
    try:
        with Image.open(BytesIO(upload_bytes)) as image:
            image.verify()
        with Image.open(BytesIO(upload_bytes)) as image:
            image = ImageOps.exif_transpose(image)
            return image.width, image.height
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        return None, None


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def create_post(request):
    serializer = PostCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    profile = _get_profile(request)
    text = sanitize_plain_text(serializer.validated_data.get("text"))
    visibility = serializer.validated_data.get("visibility", Post.Visibility.ALUMNI)
    media_items = serializer.validated_data.get("media", [])

    if not text and not media_items:
        return Response(
            {"text": "Add text or at least one media item."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if media_items and len(media_items) > MAX_MEDIA_ITEMS:
        return Response(
            {"media": f"Maximum {MAX_MEDIA_ITEMS} media items are allowed."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        prepared_media_items = _prepare_media_items_for_post(media_items, profile)
    except MediaValidationError as exc:
        return Response({"media": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    except MediaStorageError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    post = Post.objects.create(
        author=profile,
        type=Post.Type.POST,
        text=text or "",
        visibility=visibility,
        status=Post.Status.PUBLISHED,
    )

    for item in prepared_media_items:
        PostMedia.objects.create(
            post=post,
            type=item.get("type"),
            url=item.get("url"),
            media_key=item.get("media_key"),
            mime_type=item.get("mime_type") or "",
            file_size=item.get("file_size"),
            width=item.get("width"),
            height=item.get("height"),
        )

    post = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .get(id=post.id)
    )
    return Response(_serialize_post(post, request), status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def create_article(request):
    serializer = ArticleDraftSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    profile = _get_profile(request)
    title, content, cover = _sanitize_article_payload(serializer.validated_data)
    visibility = serializer.validated_data.get("visibility", Post.Visibility.ALUMNI)

    if not title:
        return Response(
            {"article_title": "Title is required to publish."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not content:
        return Response(
            {"article_content": "Content is required to publish."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    content_size = json_size(content)
    if content_size is None or content_size > MAX_ARTICLE_CONTENT_SIZE:
        return Response(
            {"article_content": "Article content is too large."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    post = Post.objects.create(
        author=profile,
        type=Post.Type.ARTICLE,
        article_title=title,
        article_content=sanitize_rich_text(content),
        cover_image_url=cover,
        visibility=visibility,
        status=Post.Status.PUBLISHED,
    )
    post = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .get(id=post.id)
    )
    return Response(_serialize_post(post, request), status=status.HTTP_201_CREATED)


@api_view(["PUT"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def update_article(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.filter(id=post_id, type=Post.Type.ARTICLE).first()
    if not post:
        return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
    if post.author_id != getattr(profile, "id", None):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)
    if post.status != Post.Status.DRAFT:
        return Response(
            {"detail": "Only draft articles can be edited."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = ArticleDraftSerializer(data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    title, content, cover = _sanitize_article_payload(serializer.validated_data)

    if content is not None:
        content_size = json_size(content)
        if content_size is None or content_size > MAX_ARTICLE_CONTENT_SIZE:
            return Response(
                {"article_content": "Article content is too large."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    if "article_title" in serializer.validated_data:
        post.article_title = title
    if "article_content" in serializer.validated_data:
        post.article_content = content
    if "cover_image_url" in serializer.validated_data:
        post.cover_image_url = cover
    if "visibility" in serializer.validated_data:
        post.visibility = serializer.validated_data["visibility"]
    post.save()

    post = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .get(id=post.id)
    )
    return Response(_serialize_post(post, request))


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def publish_article(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.filter(id=post_id, type=Post.Type.ARTICLE).first()
    if not post:
        return Response({"detail": "Article not found."}, status=status.HTTP_404_NOT_FOUND)
    if post.author_id != getattr(profile, "id", None):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)
    if post.status != Post.Status.DRAFT:
        return Response(
            {"detail": "Article is already published."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    title = sanitize_plain_text(post.article_title)
    content = post.article_content
    if not title:
        return Response(
            {"article_title": "Title is required to publish."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not content:
        return Response(
            {"article_content": "Content is required to publish."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    content_size = json_size(content)
    if content_size is None or content_size > MAX_ARTICLE_CONTENT_SIZE:
        return Response(
            {"article_content": "Article content is too large."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    post.article_title = title
    post.article_content = sanitize_rich_text(content)
    post.status = Post.Status.PUBLISHED
    post.save()

    post = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .get(id=post.id)
    )
    return Response(_serialize_post(post, request))


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def feed(request):
    profile = _get_profile(request)
    queryset = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .filter(status=Post.Status.PUBLISHED)
        .filter(_visibility_filter(profile))
        .order_by("-created_at")
    )
    if profile:
        queryset = queryset.exclude(hidden_entries__profile=profile)

    try:
        page = max(int(request.query_params.get("page", 1)), 1)
    except ValueError:
        page = 1
    try:
        page_size = min(int(request.query_params.get("page_size", 10)), 50)
    except ValueError:
        page_size = 10

    total = queryset.count()
    start = (page - 1) * page_size
    end = start + page_size
    results = queryset[start:end]

    return Response(
        {
            "count": total,
            "next": page + 1 if end < total else None,
            "previous": page - 1 if page > 1 else None,
            "results": [
                _serialize_post(post, request)
                for post in results
            ],
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def article_drafts(request):
    profile = _get_profile(request)
    queryset = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .filter(author=profile, type=Post.Type.ARTICLE, status=Post.Status.DRAFT)
        .order_by("-updated_at")
    )
    return Response([_serialize_post(post, request) for post in queryset])


@api_view(["GET", "PUT", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def post_detail(request, post_id):
    profile = _get_profile(request)
    post = (
        Post.objects.select_related("author__user")
        .prefetch_related("media", "likes", "comments")
        .filter(id=post_id)
        .first()
    )
    if not post:
        return Response({"detail": "Post not found."}, status=status.HTTP_404_NOT_FOUND)

    is_admin = is_admin_or_moderator(profile)
    can_view = post.status == Post.Status.PUBLISHED and (
        post.visibility != Post.Visibility.PRIVATE
        or post.author_id == profile.id
        or is_admin
    )
    if request.method == "GET":
        if not can_view:
            return Response(
                {"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN
            )
        return Response(_serialize_post(post, request))

    if request.method == "DELETE":
        if post.author_id != profile.id and not is_admin:
            return Response(
                {"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN
            )
        post.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    if post.author_id != profile.id:
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)

    serializer = PostUpdateSerializer(data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)

    if post.type == Post.Type.POST:
        if "content" in serializer.validated_data or "text" in serializer.validated_data:
            raw_content = serializer.validated_data.get(
                "content",
                serializer.validated_data.get("text"),
            )
            cleaned_content = sanitize_plain_text(raw_content) or ""
            if not cleaned_content:
                return Response(
                    {"content": "Content cannot be empty."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            post.text = cleaned_content
        if "visibility" in serializer.validated_data:
            post.visibility = serializer.validated_data["visibility"]
        post.save()
        return Response(_serialize_post(post, request))

    if post.status != Post.Status.DRAFT:
        return Response(
            {"detail": "Only draft articles can be edited."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    title, content, cover = _sanitize_article_payload(serializer.validated_data)
    if "article_title" in serializer.validated_data:
        post.article_title = title
    if "article_content" in serializer.validated_data:
        content_size = json_size(content)
        if content_size is None or content_size > MAX_ARTICLE_CONTENT_SIZE:
            return Response(
                {"article_content": "Article content is too large."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        post.article_content = content
    if "cover_image_url" in serializer.validated_data:
        post.cover_image_url = cover
    if "visibility" in serializer.validated_data:
        post.visibility = serializer.validated_data["visibility"]
    post.save()
    return Response(_serialize_post(post, request))


@api_view(["POST", "DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def hide_post(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.filter(id=post_id).first()
    if not post:
        return Response({"detail": "Post not found."}, status=status.HTTP_404_NOT_FOUND)
    if not _can_view_post(post, profile):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)
    if post.author_id == getattr(profile, "id", None):
        return Response(
            {"detail": "You cannot hide your own post."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if request.method == "DELETE":
        HiddenPost.objects.filter(post=post, profile=profile).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    hidden_entry, created = HiddenPost.objects.get_or_create(post=post, profile=profile)
    response_status = status.HTTP_201_CREATED if created else status.HTTP_200_OK
    return Response(
        {"hidden": True, "postId": post.id, "hiddenAt": hidden_entry.created_at},
        status=response_status,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def report_post(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.filter(id=post_id).first()
    if not post:
        return Response({"detail": "Post not found."}, status=status.HTTP_404_NOT_FOUND)
    if not _can_view_post(post, profile):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)
    if post.author_id == getattr(profile, "id", None):
        return Response(
            {"detail": "You cannot report your own post."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    serializer = PostReportInputSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    duplicate_window_start = timezone.now() - timedelta(hours=24)
    if PostReport.objects.filter(
        post=post,
        reporter=profile,
        created_at__gte=duplicate_window_start,
    ).exists():
        return Response(
            {"detail": "You already reported this post."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    report = PostReport.objects.create(
        post=post,
        reporter=profile,
        reason=serializer.validated_data["reason"],
        details=serializer.validated_data.get("details", ""),
    )
    response_serializer = PostReportSerializer(report)
    return Response(response_serializer.data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def toggle_post_like(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.filter(id=post_id).first()
    if not post:
        return Response({"detail": "Post not found."}, status=status.HTTP_404_NOT_FOUND)
    if not _can_view_post(post, profile):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)

    try:
        with transaction.atomic():
            like, created = PostLike.objects.get_or_create(post=post, profile=profile)
            if created:
                liked_by_me = True
            else:
                like.delete()
                liked_by_me = False
    except IntegrityError:
        existing = PostLike.objects.filter(post=post, profile=profile)
        if existing.exists():
            existing.delete()
            liked_by_me = False
        else:
            PostLike.objects.create(post=post, profile=profile)
            liked_by_me = True

    like_count = PostLike.objects.filter(post=post).count()
    return Response({"likedByMe": liked_by_me, "likeCount": like_count})


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def post_comments(request, post_id):
    profile = _get_profile(request)
    post = Post.objects.select_related("author").filter(id=post_id).first()
    if not post:
        return Response({"detail": "Post not found."}, status=status.HTTP_404_NOT_FOUND)
    if not _can_view_post(post, profile):
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)

    if request.method == "GET":
        try:
            cursor = int(request.query_params.get("cursor", 0))
        except (TypeError, ValueError):
            cursor = 0
        cursor = max(cursor, 0)
        page_size = 20
        queryset = PostComment.objects.select_related("profile__user").filter(post=post)
        queryset = queryset.order_by("-created_at", "-id")
        comment_count = queryset.count()
        items = list(queryset[cursor : cursor + page_size])
        next_cursor = cursor + page_size if cursor + page_size < comment_count else None
        serializer = PostCommentSerializer(
            items, many=True, context={"request": request}
        )
        return Response(
            {
                "items": serializer.data,
                "nextCursor": str(next_cursor) if next_cursor is not None else None,
                "commentCount": comment_count,
            }
        )

    serializer = PostCommentInputSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    content = sanitize_plain_text(serializer.validated_data["content"]) or ""
    if not content:
        return Response(
            {"content": "Comment cannot be empty."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if len(content) > 500:
        return Response(
            {"content": "Comment must be 500 characters or less."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    comment = PostComment.objects.create(
        post=post,
        profile=profile,
        content=content,
    )
    comment_count = PostComment.objects.filter(post=post).count()
    comment = PostComment.objects.select_related("profile__user").get(id=comment.id)
    serialized = PostCommentSerializer(comment, context={"request": request}).data
    return Response(
        {"comment": serialized, "commentCount": comment_count},
        status=status.HTTP_201_CREATED,
    )


@api_view(["DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def delete_post_comment(request, comment_id):
    profile = _get_profile(request)
    comment = PostComment.objects.select_related("post").filter(id=comment_id).first()
    if not comment:
        return Response(
            {"detail": "Comment not found."}, status=status.HTTP_404_NOT_FOUND
        )
    if comment.profile_id != profile.id:
        return Response({"detail": "Not allowed."}, status=status.HTTP_403_FORBIDDEN)
    post_id = comment.post_id
    comment.delete()
    comment_count = PostComment.objects.filter(post_id=post_id).count()
    return Response({"ok": True, "postId": post_id, "commentCount": comment_count})


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def upload_media(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    upload = request.FILES.get("file")
    if not upload:
        return Response(
            {"detail": "File is required."}, status=status.HTTP_400_BAD_REQUEST
        )
    if upload.size > MAX_UPLOAD_BYTES:
        return Response(
            {"detail": "File exceeds upload limit."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    content_type = (upload.content_type or "").lower()
    if content_type not in ALLOWED_UPLOAD_TYPES:
        return Response(
            {"detail": "Unsupported file type."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    upload_bytes = upload.read()
    if not upload_bytes:
        return Response(
            {"detail": "Uploaded file is empty."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    media_type = (
        PostMedia.MediaType.VIDEO
        if content_type in VIDEO_UPLOAD_TYPES
        else PostMedia.MediaType.IMAGE
    )
    width = None
    height = None
    if media_type == PostMedia.MediaType.IMAGE:
        width, height = _extract_image_dimensions(upload_bytes)
        if not width or not height:
            return Response(
                {"detail": "Unsupported or corrupted image."},
                status=status.HTTP_400_BAD_REQUEST,
            )

    media_key = build_post_media_key(profile.id, upload.name, content_type)

    try:
        storage = get_post_media_storage()
        uploaded_media = storage.upload_bytes(
            key=media_key,
            content=upload_bytes,
            content_type=content_type,
        )
    except MediaStorageError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    return Response(
        {
            "type": media_type,
            "media_key": uploaded_media.key,
            "url": uploaded_media.url,
            "mime_type": content_type,
            "content_type": content_type,
            "file_size": len(upload_bytes),
            "width": width,
            "height": height,
        },
        status=status.HTTP_201_CREATED,
    )
