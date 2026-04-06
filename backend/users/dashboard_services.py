from __future__ import annotations

from datetime import datetime

from django.db.models import Count, Q

from connections.models import Connection, ConnectionRequest
from csr.models import CsrDonation, CsrParticipation, CsrVolunteerSignup
from events.models import EventRegistration
from jobs.models import JobApplication
from mentorship.models import MentorshipRequest

from .models import Profile, UserActivityLog, UserSettings


ACTIVE_MENTORSHIP_STATUSES = {
    MentorshipRequest.Status.APPROVED,
    MentorshipRequest.Status.SCHEDULED,
}
DEFAULT_ACTIVITY_PAGE_SIZE = 20
MIN_ACTIVITY_PAGE_SIZE = 5
MAX_ACTIVITY_PAGE_SIZE = 100
MAX_SOURCE_ROWS = 50


def _clamp_int(value, *, default: int, minimum: int, maximum: int) -> int:
    try:
        parsed = int(str(value).strip())
    except (TypeError, ValueError, AttributeError):
        return default
    return max(minimum, min(parsed, maximum))


def _profile_display_name(profile: Profile) -> str:
    full_name = f"{profile.user.first_name} {profile.user.last_name}".strip()
    return full_name or profile.user.get_username()


def get_or_create_user_settings(user, profile: Profile | None = None) -> UserSettings:
    defaults = {
        "email_notifications_enabled": True,
        "push_notifications_enabled": True,
        "event_notifications_enabled": True,
        "mentorship_notifications_enabled": True,
        "job_notifications_enabled": True,
        "csr_notifications_enabled": True,
        "profile_visibility": UserSettings.Visibility.ALUMNI,
        "network_visibility": UserSettings.Visibility.ALUMNI,
        "activity_visibility": UserSettings.Visibility.ALUMNI,
        "allow_connection_requests": True,
    }
    if profile:
        defaults.update(
            {
                "email_notifications_enabled": bool(profile.notify_email),
                "push_notifications_enabled": bool(profile.notify_in_app),
                "profile_visibility": profile.directory_visibility
                if profile.directory_visibility in UserSettings.Visibility.values
                else UserSettings.Visibility.ALUMNI,
                "allow_connection_requests": bool(profile.allow_messages),
            }
        )
    settings_obj, _ = UserSettings.objects.get_or_create(user=user, defaults=defaults)
    return settings_obj


def _connected_profile_ids(profile: Profile) -> set[int]:
    connected_ids: set[int] = set()

    accepted_requests = ConnectionRequest.objects.filter(
        Q(from_profile=profile) | Q(to_profile=profile),
        status=ConnectionRequest.Status.ACCEPTED,
    ).values_list("from_profile_id", "to_profile_id")
    for from_id, to_id in accepted_requests:
        if from_id == profile.id:
            connected_ids.add(to_id)
        elif to_id == profile.id:
            connected_ids.add(from_id)

    active_connections = Connection.objects.filter(
        Q(profile_a=profile) | Q(profile_b=profile),
        is_active=True,
    ).values_list("profile_a_id", "profile_b_id")
    for profile_a_id, profile_b_id in active_connections:
        if profile_a_id == profile.id:
            connected_ids.add(profile_b_id)
        elif profile_b_id == profile.id:
            connected_ids.add(profile_a_id)

    connected_ids.discard(profile.id)
    return connected_ids


def _profile_summary_payload(profile: Profile) -> dict[str, object]:
    return {
        "id": profile.id,
        "username": profile.user.get_username(),
        "full_name": _profile_display_name(profile),
        "first_name": profile.user.first_name,
        "last_name": profile.user.last_name,
        "email": profile.user.email,
        "program": profile.program,
        "graduation_year": profile.graduation_year,
        "headline": profile.current_occupation,
        "bio": profile.bio,
        "contact_email": profile.contact_email,
        "contact_phone": profile.contact_phone,
        "profile_image": profile.profile_picture_url,
        "updated_at": profile.updated_at,
    }


def build_dashboard_summary(profile: Profile) -> dict[str, object]:
    connected_profile_ids = _connected_profile_ids(profile)
    pending_sent = ConnectionRequest.objects.filter(
        from_profile=profile,
        status=ConnectionRequest.Status.PENDING,
    ).count()
    pending_received = ConnectionRequest.objects.filter(
        to_profile=profile,
        status=ConnectionRequest.Status.PENDING,
    ).count()

    mentorship_queryset = MentorshipRequest.objects.filter(
        Q(mentee=profile) | Q(mentor__profile=profile),
    )
    active_mentorships = mentorship_queryset.filter(
        status__in=ACTIVE_MENTORSHIP_STATUSES
    ).count()

    job_application_counts = {
        status_value: 0 for status_value in JobApplication.Status.values
    }
    for row in (
        JobApplication.objects.filter(applicant_profile=profile)
        .values("status")
        .annotate(total=Count("id"))
    ):
        job_application_counts[row["status"]] = row["total"]

    event_registration_count = EventRegistration.objects.filter(profile=profile).exclude(
        status=EventRegistration.Status.CANCELED
    ).count()

    csr_participation_queryset = CsrParticipation.objects.select_related("initiative").filter(
        user=profile
    )
    has_new_csr_records = csr_participation_queryset.exists()

    if has_new_csr_records:
        csr_donation_count = csr_participation_queryset.filter(
            participation_type__in=[
                CsrParticipation.ParticipationType.DONATION,
                CsrParticipation.ParticipationType.FUNDRAISING,
            ]
        ).exclude(
            payment_status__in=[
                CsrParticipation.PaymentStatus.FAILED,
                CsrParticipation.PaymentStatus.CANCELLED,
            ]
        ).count()
        csr_volunteer_count = csr_participation_queryset.filter(
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER
        ).exclude(
            volunteer_status=CsrParticipation.VolunteerStatus.WITHDRAWN
        ).count()
    else:
        csr_donation_count = CsrDonation.objects.filter(donor=profile).exclude(
            status=CsrDonation.Status.REFUNDED
        ).count()
        csr_volunteer_count = CsrVolunteerSignup.objects.filter(volunteer=profile).exclude(
            status=CsrVolunteerSignup.Status.CANCELED
        ).count()

    recent_event_rows = (
        EventRegistration.objects.select_related("event")
        .filter(profile=profile)
        .exclude(status=EventRegistration.Status.CANCELED)
        .order_by("-created_at")[:5]
    )
    recent_events = [
        {
            "id": row.id,
            "event_id": row.event_id,
            "title": row.event.title,
            "status": row.status,
            "registered_at": row.created_at,
        }
        for row in recent_event_rows
    ]

    if has_new_csr_records:
        recent_csr_rows = csr_participation_queryset.order_by("-created_at")[:5]
        recent_csr = [
            {
                "id": row.id,
                "initiative_id": row.initiative_id,
                "title": row.initiative.title,
                "status": row.volunteer_status or row.payment_status or "recorded",
                "joined_at": row.created_at,
            }
            for row in recent_csr_rows
        ]
    else:
        recent_csr_rows = (
            CsrVolunteerSignup.objects.select_related("initiative")
            .filter(volunteer=profile)
            .exclude(status=CsrVolunteerSignup.Status.CANCELED)
            .order_by("-created_at")[:5]
        )
        recent_csr = [
            {
                "id": row.id,
                "initiative_id": row.initiative_id,
                "title": row.initiative.title,
                "status": row.status,
                "joined_at": row.created_at,
            }
            for row in recent_csr_rows
        ]

    return {
        "profile_summary": _profile_summary_payload(profile),
        "metrics": {
            "connected_networks": len(connected_profile_ids),
            "pending_connection_requests": {
                "sent": pending_sent,
                "received": pending_received,
            },
            "active_mentorships": active_mentorships,
            "job_applications_by_status": job_application_counts,
            "registered_events": event_registration_count,
            "csr_participation": csr_donation_count + csr_volunteer_count,
        },
        "recent": {
            "events": recent_events,
            "csr_history": recent_csr,
        },
    }


def _activity_item(
    *,
    activity_type: str,
    description: str,
    created_at: datetime,
    metadata: dict | None = None,
) -> dict[str, object]:
    return {
        "activity_type": activity_type,
        "description": description,
        "created_at": created_at,
        "metadata": metadata or None,
    }


def _connection_activity(profile: Profile) -> list[dict[str, object]]:
    rows = (
        ConnectionRequest.objects.select_related("from_profile__user", "to_profile__user")
        .filter(Q(from_profile=profile) | Q(to_profile=profile))
        .order_by("-updated_at")[:MAX_SOURCE_ROWS]
    )
    items: list[dict[str, object]] = []
    for row in rows:
        if row.status == ConnectionRequest.Status.ACCEPTED:
            other = row.to_profile if row.from_profile_id == profile.id else row.from_profile
            items.append(
                _activity_item(
                    activity_type=UserActivityLog.ActivityType.CONNECTION_ACCEPTED,
                    description=f"Connected with {_profile_display_name(other)}.",
                    created_at=row.updated_at,
                    metadata={"request_id": row.id, "status": row.status},
                )
            )
            continue

        if row.status != ConnectionRequest.Status.PENDING:
            continue

        if row.from_profile_id == profile.id:
            items.append(
                _activity_item(
                    activity_type=UserActivityLog.ActivityType.CONNECTION_SENT,
                    description=f"Sent a connection request to {_profile_display_name(row.to_profile)}.",
                    created_at=row.created_at,
                    metadata={"request_id": row.id, "status": row.status},
                )
            )
        else:
            items.append(
                _activity_item(
                    activity_type=UserActivityLog.ActivityType.CONNECTION_RECEIVED,
                    description=f"Received a connection request from {_profile_display_name(row.from_profile)}.",
                    created_at=row.created_at,
                    metadata={"request_id": row.id, "status": row.status},
                )
            )
    return items


def _mentorship_activity(profile: Profile) -> list[dict[str, object]]:
    rows = (
        MentorshipRequest.objects.select_related("mentor__profile__user", "mentee__user")
        .filter(Q(mentee=profile) | Q(mentor__profile=profile))
        .filter(status__in=[MentorshipRequest.Status.APPROVED, MentorshipRequest.Status.SCHEDULED, MentorshipRequest.Status.COMPLETED])
        .order_by("-updated_at")[:MAX_SOURCE_ROWS]
    )
    items: list[dict[str, object]] = []
    for row in rows:
        is_mentor = row.mentor.profile_id == profile.id
        other_profile = row.mentee if is_mentor else row.mentor.profile
        timestamp = row.approved_at or row.updated_at or row.created_at
        items.append(
            _activity_item(
                activity_type=UserActivityLog.ActivityType.MENTORSHIP_STARTED,
                description=f"Mentorship with {_profile_display_name(other_profile)} is {row.status}.",
                created_at=timestamp,
                metadata={"mentorship_request_id": row.id, "status": row.status},
            )
        )
    return items


def _job_activity(profile: Profile) -> list[dict[str, object]]:
    rows = (
        JobApplication.objects.select_related("job_post")
        .filter(applicant_profile=profile)
        .order_by("-created_at")[:MAX_SOURCE_ROWS]
    )
    return [
        _activity_item(
            activity_type=UserActivityLog.ActivityType.JOB_APPLICATION_SUBMITTED,
            description=f"Applied to {row.job_post.title}.",
            created_at=row.created_at,
            metadata={
                "job_application_id": row.id,
                "job_post_id": row.job_post_id,
                "status": row.status,
            },
        )
        for row in rows
    ]


def _event_activity(profile: Profile) -> list[dict[str, object]]:
    rows = (
        EventRegistration.objects.select_related("event")
        .filter(profile=profile)
        .exclude(status=EventRegistration.Status.CANCELED)
        .order_by("-created_at")[:MAX_SOURCE_ROWS]
    )
    return [
        _activity_item(
            activity_type=UserActivityLog.ActivityType.EVENT_REGISTERED,
            description=f"Registered for {row.event.title}.",
            created_at=row.created_at,
            metadata={
                "event_registration_id": row.id,
                "event_id": row.event_id,
                "status": row.status,
            },
        )
        for row in rows
    ]


def _csr_activity(profile: Profile) -> list[dict[str, object]]:
    volunteer_rows = (
        CsrVolunteerSignup.objects.select_related("initiative")
        .filter(volunteer=profile)
        .exclude(status=CsrVolunteerSignup.Status.CANCELED)
        .order_by("-created_at")[:MAX_SOURCE_ROWS]
    )
    donation_rows = (
        CsrDonation.objects.select_related("initiative")
        .filter(donor=profile)
        .exclude(status=CsrDonation.Status.REFUNDED)
        .order_by("-created_at")[:MAX_SOURCE_ROWS]
    )
    items = [
        _activity_item(
            activity_type=UserActivityLog.ActivityType.CSR_JOINED,
            description=f"Joined CSR initiative {row.initiative.title}.",
            created_at=row.created_at,
            metadata={
                "csr_volunteer_signup_id": row.id,
                "initiative_id": row.initiative_id,
                "status": row.status,
            },
        )
        for row in volunteer_rows
    ]
    items.extend(
        [
            _activity_item(
                activity_type=UserActivityLog.ActivityType.CSR_JOINED,
                description=f"Contributed to CSR initiative {row.initiative.title}.",
                created_at=row.created_at,
                metadata={
                    "csr_donation_id": row.id,
                    "initiative_id": row.initiative_id,
                    "status": row.status,
                    "amount": str(row.amount),
                },
            )
            for row in donation_rows
        ]
    )
    return items


def build_activity_log(profile: Profile, *, page, page_size) -> dict[str, object]:
    safe_page = _clamp_int(page, default=1, minimum=1, maximum=100000)
    safe_page_size = _clamp_int(
        page_size,
        default=DEFAULT_ACTIVITY_PAGE_SIZE,
        minimum=MIN_ACTIVITY_PAGE_SIZE,
        maximum=MAX_ACTIVITY_PAGE_SIZE,
    )
    start = (safe_page - 1) * safe_page_size
    end = start + safe_page_size

    activity_items: list[dict[str, object]] = []

    stored_logs = list(
        UserActivityLog.objects.filter(user=profile.user).order_by("-created_at")[
            :MAX_SOURCE_ROWS
        ]
    )
    has_stored_login = any(
        row.activity_type == UserActivityLog.ActivityType.LOGIN for row in stored_logs
    )

    # Keep last_login as a fallback only when no persisted login activity exists.
    if profile.user.last_login and not has_stored_login:
        activity_items.append(
            _activity_item(
                activity_type=UserActivityLog.ActivityType.LOGIN,
                description="Signed in to account.",
                created_at=profile.user.last_login,
                metadata=None,
            )
        )

    activity_items.extend(
        [
            _activity_item(
                activity_type=row.activity_type,
                description=row.description,
                created_at=row.created_at,
                metadata=row.metadata,
            )
            for row in stored_logs
        ]
    )
    activity_items.extend(_connection_activity(profile))
    activity_items.extend(_mentorship_activity(profile))
    activity_items.extend(_job_activity(profile))
    activity_items.extend(_event_activity(profile))
    activity_items.extend(_csr_activity(profile))

    activity_items.sort(key=lambda item: item["created_at"], reverse=True)
    paged_items = activity_items[start:end]

    return {
        "page": safe_page,
        "page_size": safe_page_size,
        "total": len(activity_items),
        "has_next": end < len(activity_items),
        "items": paged_items,
    }
