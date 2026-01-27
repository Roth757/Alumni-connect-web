from django.contrib.auth import authenticate
from django.core.files.storage import default_storage
from pathlib import Path
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from user.models import Profile
from .permissions import IsApprovedProfile
from .models import ConnectionRequest, Post, PostComment, PostLike, PostMedia
from .sanitizers import json_size, sanitize_plain_text, sanitize_rich_text, sanitize_url
from .serializers import (
    ArticleDraftSerializer,
    PostCommentInputSerializer,
    PostCommentSerializer,
    PostCreateSerializer,
    PostSerializer,
    PostUpdateSerializer,
    ProfileSerializer,
)


MAX_ARTICLE_CONTENT_SIZE = 200_000
MAX_MEDIA_ITEMS = 6
MAX_UPLOAD_BYTES = 15 * 1024 * 1024


def is_admin_or_moderator(profile):
    return profile and profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}


def serialize_profile(profile):
    if not profile:
        return None
    return {
        "id": profile.id,
        "role": profile.role,
        "approval_status": profile.approval_status,
        "program": profile.program,
        "graduation_year": profile.graduation_year,
        "current_occupation": profile.current_occupation,
        "contact_email": profile.contact_email,
        "contact_phone": profile.contact_phone,
        "bio": profile.bio,
        "profile_picture_url": profile.profile_picture_url,
        "cover_photo_url": profile.cover_photo_url,
        "directory_visibility": profile.directory_visibility,
        "share_email": profile.share_email,
        "share_phone": profile.share_phone,
        "allow_messages": profile.allow_messages,
        "notify_email": profile.notify_email,
        "notify_sms": profile.notify_sms,
        "notify_in_app": profile.notify_in_app,
        "terms_accepted_at": profile.terms_accepted_at,
        "privacy_policy_accepted_at": profile.privacy_policy_accepted_at,
    }


def parse_boolean(value):
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value == 1
    if isinstance(value, str):
        return value.strip().lower() in {"1", "true", "yes", "on"}
    return False


def get_boolean(value, default=False):
    if value is None:
        return default
    return parse_boolean(value)


def approval_status_for_role(role):
    if role == Profile.Role.ALUMNI:
        return Profile.ApprovalStatus.PENDING
    return Profile.ApprovalStatus.APPROVED


@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok"})


@api_view(["POST"])
@permission_classes([AllowAny])
def register(request):
    username = request.data.get("username")
    email = request.data.get("email")
    password = request.data.get("password")
    first_name = request.data.get("first_name", "")
    last_name = request.data.get("last_name", "")
    role = request.data.get("role", Profile.Role.STUDENT)

    if not username or not email or not password:
        return Response(
            {"detail": "Username, email, and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if role not in Profile.Role.values:
        return Response(
            {"detail": "Invalid role selection."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    allowed_roles = {Profile.Role.STUDENT, Profile.Role.ALUMNI}
    if role not in allowed_roles:
        return Response(
            {"detail": "Role is not allowed for self-registration."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if User.objects.filter(username__iexact=username).exists():
        return Response(
            {"detail": "Username is already in use."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if User.objects.filter(email__iexact=email).exists():
        return Response(
            {"detail": "Email is already in use."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    terms_accepted = get_boolean(request.data.get("terms_accepted"))
    privacy_accepted = get_boolean(request.data.get("privacy_accepted"))
    if not terms_accepted:
        return Response(
            {"detail": "You must accept the Terms of Service."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if not privacy_accepted:
        return Response(
            {"detail": "You must accept the Privacy Policy."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    directory_visibility = request.data.get(
        "directory_visibility", Profile.DirectoryVisibility.ALUMNI
    )
    if directory_visibility not in Profile.DirectoryVisibility.values:
        return Response(
            {"detail": "Invalid directory visibility setting."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user = User.objects.create_user(
        username=username,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
    )

    profile = Profile.objects.create(
        user=user,
        role=role,
        approval_status=approval_status_for_role(role),
        program=request.data.get("program", ""),
        graduation_year=request.data.get("graduation_year") or None,
        current_occupation=request.data.get("current_occupation", ""),
        contact_email=request.data.get("contact_email", email),
        contact_phone=request.data.get("contact_phone", ""),
        bio=request.data.get("bio", ""),
        directory_visibility=directory_visibility,
        share_email=get_boolean(request.data.get("share_email")),
        share_phone=get_boolean(request.data.get("share_phone")),
        allow_messages=get_boolean(request.data.get("allow_messages"), default=True),
        notify_email=get_boolean(request.data.get("notify_email"), default=True),
        notify_sms=get_boolean(request.data.get("notify_sms")),
        notify_in_app=get_boolean(request.data.get("notify_in_app"), default=True),
        terms_accepted_at=timezone.now() if terms_accepted else None,
        privacy_policy_accepted_at=timezone.now() if privacy_accepted else None,
    )

    return Response(
        {
            "user": {
                "id": user.id,
                "username": user.get_username(),
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
            },
            "profile": serialize_profile(profile),
        },
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    username = request.data.get("username")
    email = request.data.get("email")
    password = request.data.get("password")

    if not password or not (username or email):
        return Response(
            {"detail": "Username or email and password are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not username and email:
        user = User.objects.filter(email__iexact=email).first()
        if user:
            username = user.get_username()

    user = authenticate(request, username=username, password=password)
    if user is None:
        return Response(
            {"detail": "Invalid credentials."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    profile = getattr(user, "profile", None)
    if profile and profile.approval_status != Profile.ApprovalStatus.APPROVED:
        return Response(
            {"detail": "Account pending approval."},
            status=status.HTTP_403_FORBIDDEN,
        )

    token, _ = Token.objects.get_or_create(user=user)
    return Response(
        {
            "token": token.key,
            "user": {
                "id": user.id,
                "username": user.get_username(),
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
            },
            "profile": serialize_profile(profile),
        }
    )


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

    post = Post.objects.create(
        author=profile,
        type=Post.Type.POST,
        text=text or "",
        visibility=visibility,
        status=Post.Status.PUBLISHED,
    )

    for item in media_items:
        safe_url = sanitize_url(item.get("url"))
        if not safe_url:
            post.delete()
            return Response(
                {"media": "Invalid media URL."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        PostMedia.objects.create(
            post=post,
            type=item.get("type"),
            url=safe_url,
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


@api_view(["GET", "PUT", "DELETE"])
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
        if "text" in serializer.validated_data:
            post.text = sanitize_plain_text(serializer.validated_data.get("text")) or ""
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

    content_type = upload.content_type or ""
    allowed_types = {
        "image/jpeg",
        "image/png",
        "image/webp",
        "image/gif",
        "video/mp4",
        "video/webm",
    }
    if content_type not in allowed_types:
        return Response(
            {"detail": "Unsupported file type."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    safe_name = Path(upload.name).name
    path = default_storage.save(f"uploads/{safe_name}", upload)
    url = request.build_absolute_uri(default_storage.url(path))
    return Response({"url": url, "content_type": content_type})


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    if request.auth:
        request.auth.delete()
    return Response({"detail": "Logged out."})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def me(request):
    user = request.user
    profile = getattr(user, "profile", None)
    return Response(
        {
            "user": {
                "id": user.id,
                "username": user.get_username(),
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
            },
            "profile": serialize_profile(profile),
        }
    )


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def profile_me(request):
    user = request.user
    profile = getattr(user, "profile", None)

    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    if request.method == "PATCH":
        text_fields = {
            "program",
            "current_occupation",
            "contact_email",
            "contact_phone",
            "bio",
        }
        for field in text_fields:
            if field in request.data:
                value = request.data.get(field)
                setattr(profile, field, value or "")

        if "graduation_year" in request.data:
            value = request.data.get("graduation_year")
            profile.graduation_year = value or None

        if "profile_picture_url" in request.data:
            next_url = sanitize_url(request.data.get("profile_picture_url"))
            if next_url is None and request.data.get("profile_picture_url"):
                return Response(
                    {"detail": "Invalid profile picture URL."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.profile_picture_url = next_url or ""

        if "cover_photo_url" in request.data:
            next_url = sanitize_url(request.data.get("cover_photo_url"))
            if next_url is None and request.data.get("cover_photo_url"):
                return Response(
                    {"detail": "Invalid cover photo URL."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.cover_photo_url = next_url or ""

        if "directory_visibility" in request.data:
            visibility = request.data.get("directory_visibility")
            if visibility not in Profile.DirectoryVisibility.values:
                return Response(
                    {"detail": "Invalid directory visibility setting."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            profile.directory_visibility = visibility

        boolean_fields = {
            "share_email",
            "share_phone",
            "allow_messages",
            "notify_email",
            "notify_sms",
            "notify_in_app",
        }
        for field in boolean_fields:
            if field in request.data:
                setattr(profile, field, get_boolean(request.data.get(field)))

        if "terms_accepted" in request.data:
            if get_boolean(request.data.get("terms_accepted")) and not profile.terms_accepted_at:
                profile.terms_accepted_at = timezone.now()
        if "privacy_accepted" in request.data:
            if get_boolean(request.data.get("privacy_accepted")) and not profile.privacy_policy_accepted_at:
                profile.privacy_policy_accepted_at = timezone.now()

        if "username" in request.data:
            next_username = sanitize_plain_text(request.data.get("username")) or ""
            if not next_username:
                return Response(
                    {"detail": "Username cannot be empty."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if (
                User.objects.filter(username__iexact=next_username)
                .exclude(id=user.id)
                .exists()
            ):
                return Response(
                    {"detail": "Username is already in use."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user.username = next_username

        user_fields = {"first_name", "last_name", "email"}
        for field in user_fields:
            if field in request.data:
                setattr(user, field, request.data.get(field) or "")

        user.save()
        profile.save()

    return Response(
        {
            "user": {
                "id": user.id,
                "username": user.get_username(),
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
            },
            "profile": serialize_profile(profile),
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def profile_by_username(request, username):
    profile = (
        Profile.objects.select_related("user")
        .filter(user__username__iexact=username)
        .first()
    )
    if not profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    viewer_profile = _get_profile(request)
    is_admin = viewer_profile and viewer_profile.role in {
        Profile.Role.ADMIN,
        Profile.Role.MODERATOR,
    }
    is_self = viewer_profile and viewer_profile.id == profile.id

    if not is_admin and not is_self:
        if profile.approval_status != Profile.ApprovalStatus.APPROVED:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)
        if profile.directory_visibility == Profile.DirectoryVisibility.PRIVATE:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    return Response(
        {
            "user": {
                "id": profile.user.id,
                "username": profile.user.get_username(),
                "first_name": profile.user.first_name,
                "last_name": profile.user.last_name,
            },
            "profile": ProfileSerializer(profile, context={"request": request}).data,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def profile_stats(request, profile_id):
    profile = Profile.objects.filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    viewer_profile = _get_profile(request)
    is_admin = viewer_profile and viewer_profile.role in {
        Profile.Role.ADMIN,
        Profile.Role.MODERATOR,
    }
    is_self = viewer_profile and viewer_profile.id == profile.id
    if not is_admin and not is_self:
        if profile.approval_status != Profile.ApprovalStatus.APPROVED:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)
        if profile.directory_visibility == Profile.DirectoryVisibility.PRIVATE:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    post_count = Post.objects.filter(author=profile, status=Post.Status.PUBLISHED).count()
    connections_count = ConnectionRequest.objects.filter(
        Q(from_profile=profile) | Q(to_profile=profile),
        status=ConnectionRequest.Status.ACCEPTED,
    ).count()

    return Response(
        {
            "post_count": post_count,
            "connection_count": connections_count,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def profile_posts(request, profile_id):
    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    viewer_profile = _get_profile(request)
    is_admin = viewer_profile and viewer_profile.role in {
        Profile.Role.ADMIN,
        Profile.Role.MODERATOR,
    }
    is_self = viewer_profile and viewer_profile.id == profile.id
    is_connected = _is_connected(viewer_profile, profile)

    if not is_admin and not is_self:
        if profile.approval_status != Profile.ApprovalStatus.APPROVED:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)
        if profile.directory_visibility == Profile.DirectoryVisibility.PRIVATE:
            return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    queryset = Post.objects.select_related("author__user").prefetch_related(
        "media", "likes", "comments"
    )
    queryset = queryset.filter(author=profile)

    if is_self:
        queryset = queryset.order_by("-created_at")
    else:
        queryset = queryset.filter(status=Post.Status.PUBLISHED)
        if is_connected:
            queryset = queryset.filter(
                Q(visibility=Post.Visibility.PUBLIC)
                | Q(visibility=Post.Visibility.ALUMNI)
            )
        else:
            queryset = queryset.filter(visibility=Post.Visibility.PUBLIC)
        queryset = queryset.order_by("-created_at")

    return Response([_serialize_post(post, request) for post in queryset])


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
