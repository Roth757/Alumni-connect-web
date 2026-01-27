from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework import status

from user.models import Profile
from .permissions import IsApprovedProfile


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
    if role in {Profile.Role.ALUMNI, Profile.Role.EMPLOYER}:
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
