import time
import logging
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.core.cache import cache
from django.db import connection, reset_queries
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

logger = logging.getLogger(__name__)

from api.permissions import IsApprovedProfile
from api.sanitizers import sanitize_plain_text, sanitize_url
from connections.models import ConnectionRequest
from posts.models import Post
from posts.serializers import PostSerializer

from .serializers import ProfileSerializer

from .activity import record_activity
from .models import Profile, UserActivityLog, ensure_superuser_profile
from .media import ImageValidationError, build_media_url, save_profile_image


def is_admin_or_moderator(profile):
    return profile and (
        profile.user.is_superuser
        or profile.role in {Profile.Role.ADMIN, Profile.Role.MODERATOR}
    )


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
        "avatar_version": profile.avatar_version,
        "cover_photo_url": profile.cover_photo_url,
        "cover_version": profile.cover_version,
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


def build_profile_response(user, profile):
    return {
        "user": {
            "id": user.id,
            "username": user.get_username(),
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
        },
        "profile": serialize_profile(profile),
        "avatarUrl": profile.profile_picture_url if profile else "",
        "avatarVersion": profile.avatar_version if profile else None,
        "coverUrl": profile.cover_photo_url if profile else "",
        "coverVersion": profile.cover_version if profile else None,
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


def approval_status_for_role(_role):
    workflow = "manual"
    try:
        from admin_panel.models import SystemSetting

        setting = SystemSetting.objects.filter(
            key="profile_approval_workflow"
        ).values_list("value", flat=True).first()
        if isinstance(setting, str):
            workflow = setting.strip().lower()
    except Exception:
        workflow = "manual"

    if workflow == "auto":
        return Profile.ApprovalStatus.APPROVED
    return Profile.ApprovalStatus.PENDING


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

    profile = ensure_superuser_profile(user)
    if profile and profile.approval_status != Profile.ApprovalStatus.APPROVED:
        return Response(
            {"detail": "Account pending approval."},
            status=status.HTTP_403_FORBIDDEN,
        )

    user.last_login = timezone.now()
    user.save(update_fields=["last_login"])
    record_activity(
        user=user,
        activity_type=UserActivityLog.ActivityType.LOGIN,
        description="Signed in to account.",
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


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def logout(request):
    if request.auth:
        request.auth.delete()
    return Response({"detail": "Logged out."})


def _get_profile(request):
    return ensure_superuser_profile(request.user)


def _serialize_post(post, request):
    return PostSerializer(post, context={"request": request}).data


def _get_upload(request, field_name):
    return request.FILES.get(field_name) or request.FILES.get("file")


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


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def me(request):
    user = request.user
    profile = ensure_superuser_profile(user)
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
    start_time = time.time()
    reset_queries()
    
    user = request.user
    # Use select_related to avoid N+1 query
    profile = ensure_superuser_profile(user)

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
            next_url = next_url or ""
            if profile.profile_picture_url != next_url:
                profile.avatar_version = (profile.avatar_version or 0) + 1
            profile.profile_picture_url = next_url

        if "cover_photo_url" in request.data:
            next_url = sanitize_url(request.data.get("cover_photo_url"))
            if next_url is None and request.data.get("cover_photo_url"):
                return Response(
                    {"detail": "Invalid cover photo URL."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            next_url = next_url or ""
            if profile.cover_photo_url != next_url:
                profile.cover_version = (profile.cover_version or 0) + 1
            profile.cover_photo_url = next_url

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
        record_activity(
            user=user,
            activity_type=UserActivityLog.ActivityType.PROFILE_UPDATED,
            description="Updated profile information.",
        )
        # Invalidate cache on update
        cache.delete(f"profile_me_{user.id}")

    # For GET requests, use caching (5 minute TTL)
    if request.method == "GET":
        cache_key = f"profile_me_{user.id}"
        should_cache = not user.is_superuser
        if not should_cache:
            cache.delete(cache_key)

        cached_response = cache.get(cache_key) if should_cache else None
        if should_cache and cached_response:
            response = Response(cached_response)
            response["X-Cache"] = "HIT"
        else:
            response_data = build_profile_response(user, profile)
            if should_cache:
                cache.set(cache_key, response_data, 300)  # 5 minutes
            response = Response(response_data)
            response["X-Cache"] = "MISS" if should_cache else "BYPASS"
        # Prevent browser from caching across different users
        response["Cache-Control"] = "no-store"
        response["Vary"] = "Authorization"
    else:
        response = Response(build_profile_response(user, profile))
    
    # Log timing and query count
    elapsed = time.time() - start_time
    query_count = len(connection.queries)
    logger.info(f"profile_me {request.method} - {elapsed:.3f}s - {query_count} queries")
    
    return response


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def upload_profile_avatar(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    upload = _get_upload(request, "avatar")
    if not upload:
        return Response(
            {"detail": "File is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        path = save_profile_image(upload, profile.id, "avatar", (256, 256))
    except ImageValidationError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile.profile_picture_url = build_media_url(request, path)
    profile.avatar_version = (profile.avatar_version or 0) + 1
    profile.save(update_fields=["profile_picture_url", "avatar_version"])
    return Response(build_profile_response(request.user, profile))


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile])
def upload_profile_cover(request):
    profile = _get_profile(request)
    if not profile:
        return Response(
            {"detail": "Profile not found."},
            status=status.HTTP_404_NOT_FOUND,
        )

    upload = _get_upload(request, "cover")
    if not upload:
        return Response(
            {"detail": "File is required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        path = save_profile_image(upload, profile.id, "cover", (1500, 500))
    except ImageValidationError as exc:
        return Response(
            {"detail": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile.cover_photo_url = build_media_url(request, path)
    profile.cover_version = (profile.cover_version or 0) + 1
    profile.save(update_fields=["cover_photo_url", "cover_version"])
    return Response(build_profile_response(request.user, profile))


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
