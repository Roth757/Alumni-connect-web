import secrets
import string
import uuid

from django.db import models

from users.models import Profile


class Event(models.Model):
    class Category(models.TextChoices):
        GENERAL = "general", "General"
        REUNION = "reunion", "Reunion"
        NETWORKING = "networking", "Networking"
        WORKSHOP = "workshop", "Workshop"
        SOCIAL = "social", "Social"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        LIVE = "live", "Live"
        COMPLETED = "completed", "Completed"
        CANCELED = "canceled", "Canceled"

    created_by = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="events_created"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    description_rich = models.JSONField(blank=True, null=True)
    location = models.CharField(max_length=200, blank=True)
    start_at = models.DateTimeField()
    end_at = models.DateTimeField(blank=True, null=True)
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.GENERAL,
    )
    capacity = models.PositiveIntegerField(blank=True, null=True)
    registration_fee = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
    )
    registration_currency = models.CharField(max_length=3, default="USD")
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_event"
        indexes = [
            models.Index(fields=["start_at", "status"]),
            models.Index(fields=["category"]),
        ]


class EventRegistration(models.Model):
    class Status(models.TextChoices):
        REGISTERED = "registered", "Registered"
        CANCELED = "canceled", "Canceled"
        ATTENDED = "attended", "Attended"
        WAITLISTED = "waitlisted", "Waitlisted"

    event = models.ForeignKey(
        Event, on_delete=models.CASCADE, related_name="registrations"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="event_registrations"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.REGISTERED
    )
    confirmation_code = models.CharField(
        max_length=20,
        unique=True,
        blank=True,
        null=True,
        db_index=True,
    )
    qr_token = models.UUIDField(unique=True, blank=True, null=True, db_index=True)
    checked_in_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_eventregistration"
        constraints = [
            models.UniqueConstraint(
                fields=["event", "profile"],
                name="unique_event_registration",
            )
        ]

    @classmethod
    def generate_confirmation_code(cls):
        alphabet = string.ascii_uppercase + string.digits
        for _ in range(16):
            candidate = f"EVT-{''.join(secrets.choice(alphabet) for _ in range(8))}"
            if not cls.objects.filter(confirmation_code=candidate).exists():
                return candidate
        return f"EVT-{uuid.uuid4().hex[:8].upper()}"

    @classmethod
    def generate_qr_token(cls):
        candidate = uuid.uuid4()
        while cls.objects.filter(qr_token=candidate).exists():
            candidate = uuid.uuid4()
        return candidate

    def ensure_checkin_artifacts(self):
        if not self.confirmation_code:
            self.confirmation_code = self.generate_confirmation_code()
        if not self.qr_token:
            self.qr_token = self.generate_qr_token()

    def save(self, *args, **kwargs):
        self.ensure_checkin_artifacts()
        super().save(*args, **kwargs)


class EventCheckIn(models.Model):
    class Method(models.TextChoices):
        QR = "qr", "QR"
        CONFIRMATION = "confirmation", "Confirmation"
        MANUAL = "manual", "Manual"

    event = models.ForeignKey(
        Event, on_delete=models.CASCADE, related_name="checkins"
    )
    registration = models.ForeignKey(
        EventRegistration, on_delete=models.CASCADE, related_name="checkins"
    )
    checked_in_profile = models.ForeignKey(
        Profile,
        on_delete=models.SET_NULL,
        related_name="event_checkins_logged",
        blank=True,
        null=True,
    )
    method = models.CharField(max_length=20, choices=Method.choices, default=Method.MANUAL)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_eventcheckin"
        indexes = [
            models.Index(fields=["event", "created_at"]),
            models.Index(fields=["registration", "created_at"]),
        ]


class Notification(models.Model):
    class Type(models.TextChoices):
        EVENT_CREATED = "event_created", "Event created"
        EVENT_UPDATED = "event_updated", "Event updated"
        JOB_APPLICATION_SUBMITTED = "job_application_submitted", "Job application submitted"
        JOB_APPLICATION_CONTACTED = "job_application_contacted", "Job application contacted"

    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="notifications"
    )
    event = models.ForeignKey(
        "Event",
        on_delete=models.CASCADE,
        related_name="notifications",
        blank=True,
        null=True,
    )
    type = models.CharField(max_length=40, choices=Type.choices)
    title = models.CharField(max_length=200)
    body = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        db_table = "api_notification"
