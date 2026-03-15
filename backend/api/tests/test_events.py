from datetime import timedelta

from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from api.models import Event, EventRegistration
from users.models import Profile


def create_user(username, email):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


def create_event(created_by):
    return Event.objects.create(
        created_by=created_by.profile,
        title="Community Meetup",
        description="Meet and connect with alumni.",
        location="AUPP Campus",
        start_at=timezone.now() + timedelta(days=5),
        category=Event.Category.NETWORKING,
        status=Event.Status.LIVE,
    )


class EventRegistrationTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_duplicate_registration_returns_400(self):
        attendee = create_user("event_attendee", "event_attendee@example.com")
        organizer = create_user("event_organizer", "event_organizer@example.com")
        event = create_event(organizer)
        EventRegistration.objects.create(
            event=event,
            profile=attendee.profile,
            status=EventRegistration.Status.REGISTERED,
        )
        self.client.force_authenticate(user=attendee)

        response = self.client.post(
            "/api/v1/event-registrations/",
            {"event": event.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            response.data.get("error"),
            "You are already registered for this event.",
        )
        self.assertEqual(
            EventRegistration.objects.filter(event=event, profile=attendee.profile).count(),
            1,
        )

    def test_post_reactivates_canceled_registration(self):
        attendee = create_user("event_returning", "event_returning@example.com")
        organizer = create_user("event_host", "event_host@example.com")
        event = create_event(organizer)
        registration = EventRegistration.objects.create(
            event=event,
            profile=attendee.profile,
            status=EventRegistration.Status.CANCELED,
        )
        self.client.force_authenticate(user=attendee)

        response = self.client.post(
            "/api/v1/event-registrations/",
            {"event": event.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        registration.refresh_from_db()
        self.assertEqual(registration.status, EventRegistration.Status.REGISTERED)
        self.assertEqual(response.data.get("id"), registration.id)
        self.assertEqual(
            EventRegistration.objects.filter(event=event, profile=attendee.profile).count(),
            1,
        )

    def test_event_filters_support_timeframe_category_and_query(self):
        attendee = create_user("event_filter_attendee", "event_filter_attendee@example.com")
        organizer = create_user("event_filter_organizer", "event_filter_organizer@example.com")

        future_networking = Event.objects.create(
            created_by=organizer.profile,
            title="Future Networking Mixer",
            description="Career connections.",
            location="Campus Hall",
            start_at=timezone.now() + timedelta(days=7),
            category=Event.Category.NETWORKING,
            status=Event.Status.LIVE,
        )
        Event.objects.create(
            created_by=organizer.profile,
            title="Past Workshop",
            description="Resume training.",
            location="Library",
            start_at=timezone.now() - timedelta(days=2),
            category=Event.Category.WORKSHOP,
            status=Event.Status.COMPLETED,
        )

        self.client.force_authenticate(user=attendee)
        response = self.client.get(
            "/api/v1/events/",
            {
                "timeframe": "upcoming",
                "category": Event.Category.NETWORKING,
                "q": "mixer",
            },
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = [item["id"] for item in response.data]
        self.assertEqual(ids, [future_networking.id])
