from __future__ import annotations

from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from api.permissions import IsApprovedProfile
from connections.models import Connection
from csr.models import CsrParticipation
from events.models import Event
from events.serializers import EventSerializer
from jobs.models import JobPost
from jobs.permissions import is_authorized_personnel
from jobs.serializers import JobPostSerializer
from messaging.models import Message, MessageReport, ModerationAssignment
from messaging.serializers import MessageReportSerializer, ModerationAssignmentSerializer
from news.models import NewsPost
from news.serializers import NewsPostSerializer
from posts.models import Post, PostReport
from posts.serializers import PostSerializer
from users.models import Profile
from users.serializers import ProfileSerializer

from .models import AdminAuditLog, SystemSetting
from .permissions import (
    IsAdminOnly,
    IsAdminPanelUser,
    get_request_profile,
    is_admin,
    is_content_moderator,
)
from .serializers import (
    AdminAuditLogSerializer,
    AdminUserSerializer,
    AdminUserUpdateSerializer,
    JobDecisionSerializer,
    ModerationResolveSerializer,
    ModeratorAssignSerializer,
    RegistrationDecisionSerializer,
    SystemSettingSerializer,
    SystemSettingUpdateSerializer,
)


DEFAULT_SYSTEM_SETTINGS = {
    "job_posting_duration_days": {
        "category": "jobs",
        "value": 60,
        "default_value": 60,
        "value_type": SystemSetting.ValueType.INTEGER,
        "description": "Default number of days before an approved job expires.",
    },
    "profile_approval_workflow": {
        "category": "users",
        "value": "manual",
        "default_value": "manual",
        "value_type": SystemSetting.ValueType.STRING,
        "description": "Workflow mode for profile approvals (manual or auto).",
    },
}


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "").strip()
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def _audit(
    request,
    *,
    module: str,
    action: str,
    target_type: str = "",
    target_id: str = "",
    result: str = AdminAuditLog.Result.SUCCESS,
    message: str = "",
    metadata: dict | None = None,
):
    actor = request.user if getattr(request, "user", None) and request.user.is_authenticated else None
    AdminAuditLog.objects.create(
        actor=actor,
        module=module,
        action=action,
        target_type=target_type,
        target_id=str(target_id or ""),
        result=result,
        message=message,
        metadata=metadata or None,
        ip_address=_client_ip(request),
        user_agent=str(request.META.get("HTTP_USER_AGENT", ""))[:255],
    )


def _ensure_default_settings():
    for key, payload in DEFAULT_SYSTEM_SETTINGS.items():
        SystemSetting.objects.get_or_create(
            key=key,
            defaults={
                "category": payload["category"],
                "value": payload["value"],
                "default_value": payload["default_value"],
                "value_type": payload["value_type"],
                "description": payload["description"],
                "is_editable": True,
            },
        )


def _setting_value(key: str, default):
    _ensure_default_settings()
    setting = SystemSetting.objects.filter(key=key).first()
    if not setting:
        return default
    if setting.value is None:
        return default
    return setting.value


def _parse_flagged_item_id(item_id: str):
    normalized = str(item_id or "").strip()
    if normalized.startswith("post-") and normalized[5:].isdigit():
        return "post_report", int(normalized[5:])
    if normalized.startswith("message-") and normalized[8:].isdigit():
        return "message_report", int(normalized[8:])
    return None, None


def _moderation_item_from_post_report(report, request):
    reporter_data = ProfileSerializer(report.reporter, context={"request": request}).data
    target_profile = report.post.author if report.post_id else None
    target_data = (
        ProfileSerializer(target_profile, context={"request": request}).data
        if target_profile
        else None
    )
    return {
        "id": f"post-{report.id}",
        "source": "post_report",
        "status": report.status,
        "reason_code": report.reason,
        "details": report.details,
        "created_at": report.created_at,
        "reporter": reporter_data,
        "target_profile": target_data,
        "preview": report.post.text if report.post_id else "",
        "object_id": report.id,
    }


def _moderation_item_from_message_report(report, request):
    reporter_data = ProfileSerializer(report.reporter, context={"request": request}).data
    target_data = ProfileSerializer(
        report.reported_profile,
        context={"request": request},
    ).data
    return {
        "id": f"message-{report.id}",
        "source": "message_report",
        "status": report.status,
        "reason_code": report.reason_code,
        "details": report.details,
        "created_at": report.created_at,
        "reporter": reporter_data,
        "target_profile": target_data,
        "preview": report.message.body,
        "object_id": report.id,
    }


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def dashboard_overview(request):
    users_total = Profile.objects.count()
    users_approved = Profile.objects.filter(
        approval_status=Profile.ApprovalStatus.APPROVED
    ).count()
    users_pending = Profile.objects.filter(
        approval_status=Profile.ApprovalStatus.PENDING
    ).count()
    users_rejected = Profile.objects.filter(
        approval_status=Profile.ApprovalStatus.REJECTED
    ).count()
    users_suspended = Profile.objects.filter(user__is_active=False).count()

    active_connections = Connection.objects.filter(is_active=True).count()

    job_counts = {
        row["status"]: row["total"]
        for row in JobPost.objects.values("status").annotate(total=Count("id"))
    }

    csr_total = CsrParticipation.objects.count()
    csr_breakdown = {
        row["participation_type"]: row["total"]
        for row in CsrParticipation.objects.values("participation_type").annotate(
            total=Count("id")
        )
    }

    queue_counts = {
        "pending_registrations": users_pending,
        "flagged_post_reports": PostReport.objects.filter(
            status=PostReport.Status.OPEN
        ).count(),
        "flagged_message_reports": MessageReport.objects.filter(
            status__in=[
                MessageReport.Status.PENDING,
                MessageReport.Status.UNDER_REVIEW,
            ]
        ).count(),
        "job_approval_queue": JobPost.objects.filter(
            status__in=[JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION]
        ).count(),
    }

    return Response(
        {
            "generated_at": timezone.now(),
            "user_statistics": {
                "total": users_total,
                "approved": users_approved,
                "pending": users_pending,
                "rejected": users_rejected,
                "suspended": users_suspended,
            },
            "active_connections": active_connections,
            "job_postings": job_counts,
            "csr_participation": {
                "total": csr_total,
                "breakdown": csr_breakdown,
            },
            "queues": queue_counts,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def admin_users(request):
    queryset = Profile.objects.select_related("user").order_by(
        "user__last_name", "user__first_name", "id"
    )

    role = str(request.query_params.get("role", "")).strip()
    if role in Profile.Role.values:
        queryset = queryset.filter(role=role)

    approval_status = str(request.query_params.get("approval_status", "")).strip()
    if approval_status in Profile.ApprovalStatus.values:
        queryset = queryset.filter(approval_status=approval_status)

    state = str(request.query_params.get("state", "")).strip().lower()
    if state == "suspended":
        queryset = queryset.filter(user__is_active=False)
    elif state == "active":
        queryset = queryset.filter(user__is_active=True)

    query = str(request.query_params.get("q", "")).strip()
    if query:
        queryset = queryset.filter(
            Q(user__username__icontains=query)
            | Q(user__first_name__icontains=query)
            | Q(user__last_name__icontains=query)
            | Q(user__email__icontains=query)
            | Q(program__icontains=query)
            | Q(current_occupation__icontains=query)
        )

    serializer = AdminUserSerializer(queryset, many=True, context={"request": request})
    return Response(serializer.data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def suspended_users(request):
    queryset = Profile.objects.select_related("user").filter(user__is_active=False).order_by(
        "user__last_name", "user__first_name"
    )
    serializer = AdminUserSerializer(queryset, many=True, context={"request": request})
    return Response(serializer.data)


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def admin_user_detail(request, profile_id):
    actor_profile = get_request_profile(request)
    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "User profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        serializer = AdminUserSerializer(profile, context={"request": request})
        return Response(serializer.data)

    if request.method == "PATCH":
        serializer = AdminUserUpdateSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        next_role = serializer.validated_data.get("role")
        if next_role and profile.id == actor_profile.id and next_role != profile.role:
            return Response(
                {"detail": "You cannot change your own role from the admin panel."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer.save()
        _audit(
            request,
            module="users",
            action="update_user",
            target_type="profile",
            target_id=str(profile.id),
            metadata={"fields": list(serializer.validated_data.keys())},
        )
        return Response(AdminUserSerializer(profile, context={"request": request}).data)

    if profile.id == actor_profile.id:
        return Response(
            {"detail": "You cannot delete your own account from the admin panel."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    target_profile_id = profile.id
    target_user = profile.user
    target_user_id = target_user.id
    target_username = target_user.username
    target_email = target_user.email

    with transaction.atomic():
        target_user.delete()
        _audit(
            request,
            module="users",
            action="delete_user",
            target_type="profile",
            target_id=str(target_profile_id),
            metadata={
                "deleted_profile_id": target_profile_id,
                "deleted_user_id": target_user_id,
                "deleted_username": target_username,
                "deleted_email": target_email,
            },
        )

    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def suspend_user(request, profile_id):
    actor_profile = get_request_profile(request)
    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "User profile not found."}, status=status.HTTP_404_NOT_FOUND)
    if profile.id == actor_profile.id:
        return Response(
            {"detail": "You cannot suspend your own account."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if not profile.user.is_active:
        return Response({"detail": "User is already suspended."}, status=status.HTTP_409_CONFLICT)

    reason = str(request.data.get("reason", "")).strip()
    profile.user.is_active = False
    profile.user.save(update_fields=["is_active"])

    _audit(
        request,
        module="users",
        action="suspend_user",
        target_type="profile",
        target_id=str(profile.id),
        message=reason,
        metadata={"reason": reason},
    )
    return Response({"detail": "User account suspended."})


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def unsuspend_user(request, profile_id):
    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "User profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if profile.user.is_active:
        return Response({"detail": "User account is already active."}, status=status.HTTP_409_CONFLICT)

    profile.user.is_active = True
    profile.user.save(update_fields=["is_active"])

    _audit(
        request,
        module="users",
        action="unsuspend_user",
        target_type="profile",
        target_id=str(profile.id),
    )
    return Response({"detail": "User account reactivated."})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def registration_queue(request):
    queryset = Profile.objects.select_related("user").filter(
        approval_status=Profile.ApprovalStatus.PENDING
    )
    role = str(request.query_params.get("role", "")).strip()
    if role in Profile.Role.values:
        queryset = queryset.filter(role=role)
    queryset = queryset.order_by("created_at")
    serializer = AdminUserSerializer(queryset, many=True, context={"request": request})
    return Response(serializer.data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def approve_registration(request, profile_id):
    serializer = RegistrationDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if profile.approval_status == Profile.ApprovalStatus.APPROVED:
        return Response(
            {"detail": "User is already approved."},
            status=status.HTTP_409_CONFLICT,
        )

    profile.approval_status = Profile.ApprovalStatus.APPROVED
    profile.user.is_active = True
    profile.user.save(update_fields=["is_active"])
    profile.save(update_fields=["approval_status", "updated_at"])

    _audit(
        request,
        module="registrations",
        action="approve_registration",
        target_type="profile",
        target_id=str(profile.id),
        metadata={"review_notes": serializer.validated_data.get("review_notes", "")},
    )

    return Response(AdminUserSerializer(profile, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def reject_registration(request, profile_id):
    serializer = RegistrationDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    profile = Profile.objects.select_related("user").filter(id=profile_id).first()
    if not profile:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if profile.approval_status == Profile.ApprovalStatus.REJECTED:
        return Response(
            {"detail": "User is already rejected."},
            status=status.HTTP_409_CONFLICT,
        )

    profile.approval_status = Profile.ApprovalStatus.REJECTED
    profile.save(update_fields=["approval_status", "updated_at"])

    _audit(
        request,
        module="registrations",
        action="reject_registration",
        target_type="profile",
        target_id=str(profile.id),
        metadata={"review_notes": serializer.validated_data.get("review_notes", "")},
    )

    return Response(AdminUserSerializer(profile, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def moderators(request):
    assignments = ModerationAssignment.objects.select_related(
        "moderator__user",
        "assigned_by__user",
    ).order_by("-assigned_at")
    candidates = Profile.objects.select_related("user").filter(
        role__in=[Profile.Role.STAFF, Profile.Role.MODERATOR, Profile.Role.ADMIN]
    )
    return Response(
        {
            "assignments": ModerationAssignmentSerializer(
                assignments,
                many=True,
                context={"request": request},
            ).data,
            "candidates": ProfileSerializer(
                candidates,
                many=True,
                context={"request": request},
            ).data,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def assign_moderator(request):
    serializer = ModeratorAssignSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    actor_profile = get_request_profile(request)
    candidate = Profile.objects.select_related("user").filter(
        id=serializer.validated_data["profile_id"]
    ).first()
    if not candidate:
        return Response({"detail": "Profile not found."}, status=status.HTTP_404_NOT_FOUND)

    if candidate.role not in {Profile.Role.STAFF, Profile.Role.MODERATOR, Profile.Role.ADMIN}:
        return Response(
            {"detail": "Only staff, moderator, or admin profiles can be assigned."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        assignment, _ = ModerationAssignment.objects.update_or_create(
            moderator=candidate,
            defaults={
                "assigned_by": actor_profile,
                "is_active": True,
                "notes": serializer.validated_data.get("notes", "").strip(),
                "revoked_at": None,
            },
        )
        if candidate.role == Profile.Role.STAFF:
            candidate.role = Profile.Role.MODERATOR
            candidate.save(update_fields=["role", "updated_at"])

    _audit(
        request,
        module="roles",
        action="assign_moderator",
        target_type="profile",
        target_id=str(candidate.id),
        metadata={"notes": serializer.validated_data.get("notes", "")},
    )

    return Response(
        ModerationAssignmentSerializer(
            assignment,
            context={"request": request},
        ).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def revoke_moderator(request, profile_id):
    actor_profile = get_request_profile(request)
    assignment = ModerationAssignment.objects.select_related("moderator__user").filter(
        moderator_id=profile_id
    ).first()
    if not assignment:
        return Response({"detail": "Moderator assignment not found."}, status=status.HTTP_404_NOT_FOUND)

    if not assignment.is_active:
        return Response(
            {"detail": "Moderator assignment is already inactive."},
            status=status.HTTP_409_CONFLICT,
        )

    assignment.is_active = False
    assignment.revoked_at = timezone.now()
    notes = str(request.data.get("notes", "")).strip()
    if notes:
        assignment.notes = notes
    assignment.assigned_by = actor_profile
    assignment.save(update_fields=["is_active", "revoked_at", "notes", "assigned_by"])

    if assignment.moderator.role == Profile.Role.MODERATOR:
        assignment.moderator.role = Profile.Role.STAFF
        assignment.moderator.save(update_fields=["role", "updated_at"])

    _audit(
        request,
        module="roles",
        action="revoke_moderator",
        target_type="profile",
        target_id=str(profile_id),
        metadata={"notes": notes},
    )

    return Response(
        ModerationAssignmentSerializer(
            assignment,
            context={"request": request},
        ).data
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def flagged_content_queue(request):
    source_filter = str(request.query_params.get("source", "")).strip()

    post_queryset = PostReport.objects.select_related(
        "reporter__user",
        "post__author__user",
    )
    message_queryset = MessageReport.objects.select_related(
        "reporter__user",
        "reported_profile__user",
        "message__sender__user",
    )

    if source_filter in {"", "post_report"}:
        post_queryset = post_queryset.filter(status=PostReport.Status.OPEN)
    else:
        post_queryset = PostReport.objects.none()

    if source_filter in {"", "message_report"}:
        message_queryset = message_queryset.filter(
            status__in=[MessageReport.Status.PENDING, MessageReport.Status.UNDER_REVIEW]
        )
    else:
        message_queryset = MessageReport.objects.none()

    items = [
        _moderation_item_from_post_report(report, request)
        for report in post_queryset
    ] + [
        _moderation_item_from_message_report(report, request)
        for report in message_queryset
    ]

    items = sorted(items, key=lambda item: item["created_at"], reverse=True)
    return Response(items)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def flagged_content_detail(request, item_id):
    source, source_id = _parse_flagged_item_id(item_id)
    if not source:
        return Response({"detail": "Invalid moderation item id."}, status=status.HTTP_400_BAD_REQUEST)

    if source == "post_report":
        report = PostReport.objects.select_related(
            "post__author__user",
            "reporter__user",
        ).filter(id=source_id).first()
        if not report:
            return Response({"detail": "Report not found."}, status=status.HTTP_404_NOT_FOUND)

        payload = _moderation_item_from_post_report(report, request)
        payload["post"] = PostSerializer(report.post, context={"request": request}).data if report.post_id else None
        return Response(payload)

    report = MessageReport.objects.select_related(
        "message__sender__user",
        "reporter__user",
        "reported_profile__user",
    ).filter(id=source_id).first()
    if not report:
        return Response({"detail": "Report not found."}, status=status.HTTP_404_NOT_FOUND)

    payload = _moderation_item_from_message_report(report, request)
    payload["message_report"] = MessageReportSerializer(
        report,
        context={"request": request},
    ).data
    return Response(payload)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def resolve_flagged_content(request, item_id):
    serializer = ModerationResolveSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    action = serializer.validated_data["action"]
    reason = serializer.validated_data.get("reason", "").strip()

    source, source_id = _parse_flagged_item_id(item_id)
    if not source:
        return Response({"detail": "Invalid moderation item id."}, status=status.HTTP_400_BAD_REQUEST)

    profile = get_request_profile(request)

    if source == "post_report":
        report = PostReport.objects.select_related("post").filter(id=source_id).first()
        if not report:
            return Response({"detail": "Report not found."}, status=status.HTTP_404_NOT_FOUND)

        if report.status != PostReport.Status.OPEN:
            return Response({"detail": "Flagged content is already resolved."}, status=status.HTTP_409_CONFLICT)

        if action == "dismiss":
            report.status = PostReport.Status.DISMISSED
            report.save(update_fields=["status"])
        elif action == "delete_post":
            post_id = report.post_id
            if report.post_id:
                report.post.delete()
            PostReport.objects.filter(post_id=post_id, status=PostReport.Status.OPEN).update(
                status=PostReport.Status.REVIEWED
            )
        else:
            report.status = PostReport.Status.REVIEWED
            report.save(update_fields=["status"])

        _audit(
            request,
            module="moderation",
            action=f"resolve_post_report:{action}",
            target_type="post_report",
            target_id=str(report.id),
            message=reason,
            metadata={"reason": reason},
        )
        return Response({"detail": "Moderation action applied."})

    report = MessageReport.objects.select_related("message").filter(id=source_id).first()
    if not report:
        return Response({"detail": "Report not found."}, status=status.HTTP_404_NOT_FOUND)

    if report.status in {MessageReport.Status.ACTION_TAKEN, MessageReport.Status.DISMISSED}:
        return Response({"detail": "Flagged content is already resolved."}, status=status.HTTP_409_CONFLICT)

    now = timezone.now()
    update_fields = ["status", "reviewed_at", "resolved_at", "resolution_notes", "updated_at"]

    if action == "dismiss":
        report.status = MessageReport.Status.DISMISSED
        report.message.moderation_status = Message.ModerationStatus.DISMISSED
        report.message.save(update_fields=["moderation_status"])
    else:
        report.status = MessageReport.Status.ACTION_TAKEN
        report.message.moderation_status = Message.ModerationStatus.ACTION_TAKEN
        if action == "delete_message":
            report.message.deleted_at = now
            report.message.save(update_fields=["moderation_status", "deleted_at"])
        else:
            report.message.save(update_fields=["moderation_status"])

    report.reviewed_at = report.reviewed_at or now
    report.resolved_at = now
    report.resolution_notes = reason
    if is_content_moderator(profile):
        report.assigned_moderator = profile
        update_fields.append("assigned_moderator")
    report.save(update_fields=update_fields)

    _audit(
        request,
        module="moderation",
        action=f"resolve_message_report:{action}",
        target_type="message_report",
        target_id=str(report.id),
        message=reason,
        metadata={"reason": reason},
    )

    return Response({"detail": "Moderation action applied."})


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def job_approval_queue(request):
    status_filter = str(request.query_params.get("status", "")).strip()
    queryset = JobPost.objects.select_related(
        "posted_by_profile__user",
        "company__created_by__user",
        "reviewed_by__user",
    ).filter(status__in=[JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION])
    if status_filter in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
        queryset = queryset.filter(status=status_filter)
    queryset = queryset.order_by("-created_at")
    data = JobPostSerializer(queryset, many=True, context={"request": request}).data
    return Response(data)


def _apply_job_approval(job, profile, feedback: str):
    duration_days = _setting_value("job_posting_duration_days", 60)
    try:
        duration_days = int(duration_days)
    except (TypeError, ValueError):
        duration_days = 60
    duration_days = max(1, min(duration_days, 365))

    now = timezone.now()
    job.status = JobPost.Status.APPROVED
    job.review_feedback = feedback
    job.reviewed_by = profile
    job.reviewed_at = now
    job.approved_at = now
    job.published_at = now
    job.expires_at = now + timedelta(days=duration_days)
    job.expired_at = None
    job.save(
        update_fields=[
            "status",
            "review_feedback",
            "reviewed_by",
            "reviewed_at",
            "approved_at",
            "published_at",
            "expires_at",
            "expired_at",
            "updated_at",
        ]
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def approve_job(request, job_id):
    serializer = JobDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    profile = get_request_profile(request)

    job = JobPost.objects.select_related("posted_by_profile__user").filter(id=job_id).first()
    if not job:
        return Response({"detail": "Job not found."}, status=status.HTTP_404_NOT_FOUND)

    if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
        return Response({"detail": "Job is already reviewed."}, status=status.HTTP_409_CONFLICT)

    feedback = serializer.validated_data.get("review_feedback", "").strip()
    _apply_job_approval(job, profile, feedback)

    _audit(
        request,
        module="jobs",
        action="approve_job",
        target_type="job",
        target_id=str(job.id),
        message=feedback,
    )

    return Response(JobPostSerializer(job, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def reject_job(request, job_id):
    serializer = JobDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    feedback = serializer.validated_data.get("review_feedback", "").strip()
    if not feedback:
        return Response(
            {"review_feedback": "Feedback is required when rejecting a job."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = get_request_profile(request)
    job = JobPost.objects.select_related("posted_by_profile__user").filter(id=job_id).first()
    if not job:
        return Response({"detail": "Job not found."}, status=status.HTTP_404_NOT_FOUND)

    if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
        return Response({"detail": "Job is already reviewed."}, status=status.HTTP_409_CONFLICT)

    job.status = JobPost.Status.REJECTED
    job.review_feedback = feedback
    job.reviewed_by = profile
    job.reviewed_at = timezone.now()
    job.save(update_fields=["status", "review_feedback", "reviewed_by", "reviewed_at", "updated_at"])

    _audit(
        request,
        module="jobs",
        action="reject_job",
        target_type="job",
        target_id=str(job.id),
        message=feedback,
    )

    return Response(JobPostSerializer(job, context={"request": request}).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def request_job_revision(request, job_id):
    serializer = JobDecisionSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    feedback = serializer.validated_data.get("review_feedback", "").strip()
    if not feedback:
        return Response(
            {"review_feedback": "Feedback is required when requesting a revision."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    profile = get_request_profile(request)
    job = JobPost.objects.select_related("posted_by_profile__user").filter(id=job_id).first()
    if not job:
        return Response({"detail": "Job not found."}, status=status.HTTP_404_NOT_FOUND)

    if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
        return Response({"detail": "Job is already reviewed."}, status=status.HTTP_409_CONFLICT)

    job.status = JobPost.Status.NEEDS_REVISION
    job.review_feedback = feedback
    job.reviewed_by = profile
    job.reviewed_at = timezone.now()
    job.save(update_fields=["status", "review_feedback", "reviewed_by", "reviewed_at", "updated_at"])

    _audit(
        request,
        module="jobs",
        action="request_job_revision",
        target_type="job",
        target_id=str(job.id),
        message=feedback,
    )

    return Response(JobPostSerializer(job, context={"request": request}).data)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def admin_news(request):
    profile = get_request_profile(request)

    if request.method == "GET":
        queryset = NewsPost.objects.select_related("author__user")
        status_filter = str(request.query_params.get("status", "")).strip()
        if status_filter in NewsPost.Status.values:
            queryset = queryset.filter(status=status_filter)
        posting_style = str(request.query_params.get("posting_style", "")).strip()
        if posting_style in NewsPost.PostingStyle.values:
            queryset = queryset.filter(posting_style=posting_style)
        query = str(request.query_params.get("q", "")).strip()
        if query:
            queryset = queryset.filter(Q(title__icontains=query) | Q(body__icontains=query))
        queryset = queryset.order_by("-published_at", "-created_at")
        serializer = NewsPostSerializer(queryset, many=True, context={"request": request})
        return Response(serializer.data)

    serializer = NewsPostSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    published_at = timezone.now() if serializer.validated_data.get("status") == NewsPost.Status.PUBLISHED else None
    post = serializer.save(author=profile, published_at=published_at)

    _audit(
        request,
        module="news",
        action="create_news",
        target_type="news_post",
        target_id=str(post.id),
    )

    return Response(
        NewsPostSerializer(post, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def admin_news_detail(request, post_id):
    profile = get_request_profile(request)
    post = NewsPost.objects.select_related("author__user").filter(id=post_id).first()
    if not post:
        return Response({"detail": "News post not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        return Response(NewsPostSerializer(post, context={"request": request}).data)

    if request.method == "PATCH":
        serializer = NewsPostSerializer(post, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        published_at = post.published_at
        status_value = serializer.validated_data.get("status")
        if status_value == NewsPost.Status.PUBLISHED and not published_at:
            published_at = timezone.now()
        serializer.save(published_at=published_at)

        _audit(
            request,
            module="news",
            action="update_news",
            target_type="news_post",
            target_id=str(post.id),
            metadata={"fields": list(serializer.validated_data.keys())},
        )
        return Response(NewsPostSerializer(post, context={"request": request}).data)

    if not is_admin(profile):
        return Response(
            {"detail": "Only admins can delete news posts."},
            status=status.HTTP_403_FORBIDDEN,
        )

    post.delete()
    _audit(
        request,
        module="news",
        action="delete_news",
        target_type="news_post",
        target_id=str(post_id),
    )
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def publish_news(request, post_id):
    post = NewsPost.objects.filter(id=post_id).first()
    if not post:
        return Response({"detail": "News post not found."}, status=status.HTTP_404_NOT_FOUND)

    if post.status == NewsPost.Status.PUBLISHED:
        return Response({"detail": "News post is already published."}, status=status.HTTP_409_CONFLICT)

    post.status = NewsPost.Status.PUBLISHED
    post.published_at = timezone.now()
    post.save(update_fields=["status", "published_at", "updated_at"])

    _audit(
        request,
        module="news",
        action="publish_news",
        target_type="news_post",
        target_id=str(post.id),
    )
    return Response(NewsPostSerializer(post, context={"request": request}).data)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def admin_events(request):
    profile = get_request_profile(request)

    if request.method == "GET":
        queryset = Event.objects.select_related("created_by__user")
        status_filter = str(request.query_params.get("status", "")).strip()
        if status_filter:
            valid_statuses = [
                token.strip()
                for token in status_filter.split(",")
                if token.strip() in Event.Status.values
            ]
            if valid_statuses:
                queryset = queryset.filter(status__in=valid_statuses)
        category = str(request.query_params.get("category", "")).strip()
        if category in Event.Category.values:
            queryset = queryset.filter(category=category)
        query = str(request.query_params.get("q", "")).strip()
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(description__icontains=query)
                | Q(location__icontains=query)
            )
        queryset = queryset.order_by("start_at", "id")
        return Response(EventSerializer(queryset, many=True, context={"request": request}).data)

    serializer = EventSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    event = serializer.save(created_by=profile)

    _audit(
        request,
        module="events",
        action="create_event",
        target_type="event",
        target_id=str(event.id),
    )

    return Response(
        EventSerializer(event, context={"request": request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(["GET", "PATCH", "DELETE"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def admin_event_detail(request, event_id):
    profile = get_request_profile(request)
    event = Event.objects.select_related("created_by__user").filter(id=event_id).first()
    if not event:
        return Response({"detail": "Event not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        return Response(EventSerializer(event, context={"request": request}).data)

    if request.method == "PATCH":
        serializer = EventSerializer(event, data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)
        serializer.save()

        _audit(
            request,
            module="events",
            action="update_event",
            target_type="event",
            target_id=str(event.id),
            metadata={"fields": list(serializer.validated_data.keys())},
        )

        return Response(EventSerializer(event, context={"request": request}).data)

    if not is_admin(profile):
        return Response(
            {"detail": "Only admins can delete events."},
            status=status.HTTP_403_FORBIDDEN,
        )

    event.delete()
    _audit(
        request,
        module="events",
        action="delete_event",
        target_type="event",
        target_id=str(event_id),
    )
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def publish_event(request, event_id):
    event = Event.objects.filter(id=event_id).first()
    if not event:
        return Response({"detail": "Event not found."}, status=status.HTTP_404_NOT_FOUND)

    if event.status == Event.Status.LIVE:
        return Response({"detail": "Event is already published."}, status=status.HTTP_409_CONFLICT)

    event.status = Event.Status.LIVE
    event.save(update_fields=["status", "updated_at"])

    _audit(
        request,
        module="events",
        action="publish_event",
        target_type="event",
        target_id=str(event.id),
    )
    return Response(EventSerializer(event, context={"request": request}).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminPanelUser])
def reports_overview(request):
    user_stats = {
        "total_users": Profile.objects.count(),
        "approved_users": Profile.objects.filter(
            approval_status=Profile.ApprovalStatus.APPROVED
        ).count(),
        "pending_users": Profile.objects.filter(
            approval_status=Profile.ApprovalStatus.PENDING
        ).count(),
        "suspended_users": Profile.objects.filter(user__is_active=False).count(),
    }

    job_stats = {
        row["status"]: row["total"]
        for row in JobPost.objects.values("status").annotate(total=Count("id"))
    }

    csr_stats = {
        "total_participations": CsrParticipation.objects.count(),
        "participation_by_type": {
            row["participation_type"]: row["total"]
            for row in CsrParticipation.objects.values("participation_type").annotate(
                total=Count("id")
            )
        },
    }

    return Response(
        {
            "generated_at": timezone.now(),
            "user_statistics": user_stats,
            "active_connections": Connection.objects.filter(is_active=True).count(),
            "job_postings": job_stats,
            "csr_participation": csr_stats,
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def reports_csr(request):
    queryset = (
        CsrParticipation.objects.select_related("initiative")
        .values(
            "initiative_id",
            "initiative__title",
            "participation_type",
            "payment_status",
            "volunteer_status",
        )
        .annotate(total=Count("id"))
        .order_by("initiative__title", "participation_type")
    )

    totals = {
        "total": CsrParticipation.objects.count(),
        "donation": CsrParticipation.objects.filter(
            participation_type=CsrParticipation.ParticipationType.DONATION
        ).count(),
        "fundraising": CsrParticipation.objects.filter(
            participation_type=CsrParticipation.ParticipationType.FUNDRAISING
        ).count(),
        "volunteer": CsrParticipation.objects.filter(
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER
        ).count(),
    }

    return Response(
        {
            "generated_at": timezone.now(),
            "totals": totals,
            "rows": list(queryset),
        }
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def system_settings(request):
    _ensure_default_settings()
    queryset = SystemSetting.objects.select_related("updated_by").order_by("category", "key")
    category = str(request.query_params.get("category", "")).strip()
    if category:
        queryset = queryset.filter(category=category)
    serializer = SystemSettingSerializer(queryset, many=True)
    return Response(serializer.data)


@api_view(["GET", "PUT", "PATCH"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def system_setting_detail(request, key):
    _ensure_default_settings()
    setting = SystemSetting.objects.select_related("updated_by").filter(key=key).first()
    if not setting:
        return Response({"detail": "Setting not found."}, status=status.HTTP_404_NOT_FOUND)

    if request.method == "GET":
        return Response(SystemSettingSerializer(setting).data)

    if not setting.is_editable:
        return Response(
            {"detail": "This setting is read-only."},
            status=status.HTTP_403_FORBIDDEN,
        )

    serializer = SystemSettingUpdateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    value = serializer.validated_data["value"]

    if setting.value_type == SystemSetting.ValueType.INTEGER:
        try:
            value = int(value)
        except (TypeError, ValueError):
            return Response({"value": "Expected an integer value."}, status=status.HTTP_400_BAD_REQUEST)
    elif setting.value_type == SystemSetting.ValueType.BOOLEAN:
        if not isinstance(value, bool):
            return Response({"value": "Expected a boolean value."}, status=status.HTTP_400_BAD_REQUEST)
    elif setting.value_type == SystemSetting.ValueType.STRING:
        value = str(value)

    setting.value = value
    setting.updated_by = request.user
    setting.save(update_fields=["value", "updated_by", "updated_at"])

    _audit(
        request,
        module="settings",
        action="update_setting",
        target_type="system_setting",
        target_id=setting.key,
        metadata={"value": value},
    )

    return Response(SystemSettingSerializer(setting).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsApprovedProfile, IsAdminOnly])
def audit_logs(request):
    queryset = AdminAuditLog.objects.select_related("actor").order_by("-created_at")

    module = str(request.query_params.get("module", "")).strip()
    if module:
        queryset = queryset.filter(module=module)

    action = str(request.query_params.get("action", "")).strip()
    if action:
        queryset = queryset.filter(action__icontains=action)

    result = str(request.query_params.get("result", "")).strip()
    if result in AdminAuditLog.Result.values:
        queryset = queryset.filter(result=result)

    actor_id = str(request.query_params.get("actor_id", "")).strip()
    if actor_id.isdigit():
        queryset = queryset.filter(actor_id=int(actor_id))

    query = str(request.query_params.get("q", "")).strip()
    if query:
        queryset = queryset.filter(
            Q(message__icontains=query)
            | Q(target_type__icontains=query)
            | Q(target_id__icontains=query)
            | Q(metadata__icontains=query)
        )

    limit = request.query_params.get("limit", 100)
    try:
        limit = int(limit)
    except (TypeError, ValueError):
        limit = 100
    limit = max(1, min(limit, 500))

    serializer = AdminAuditLogSerializer(queryset[:limit], many=True)
    return Response(serializer.data)
