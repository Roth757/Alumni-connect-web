from decimal import Decimal

from django.db import models
from django.db.models import Q
from django.utils import timezone

from users.models import Profile


class CsrInitiative(models.Model):
    class Category(models.TextChoices):
        DONATION = "donation", "Donation"
        FUNDRAISING = "fundraising", "Fundraising"
        VOLUNTEER = "volunteer", "Volunteer"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        CLOSED = "closed", "Closed"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    created_by = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_initiatives"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    objective = models.TextField(blank=True)
    category = models.CharField(
        max_length=20,
        choices=Category.choices,
        default=Category.DONATION,
    )
    funding_goal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        blank=True,
        null=True,
    )
    amount_raised = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
    )
    start_date = models.DateField(blank=True, null=True)
    end_date = models.DateField(blank=True, null=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
    )
    cover_image = models.URLField(blank=True, default="")
    location = models.CharField(max_length=200, blank=True)
    max_participants = models.PositiveIntegerField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_csrinitiative"
        indexes = [
            models.Index(fields=["category", "status"]),
            models.Index(fields=["start_date", "end_date"]),
        ]

    def is_open_for_participation(self, *, today=None):
        current_date = today or timezone.localdate()
        if self.status != self.Status.PUBLISHED:
            return False
        if self.start_date and self.start_date > current_date:
            return False
        if self.end_date and self.end_date < current_date:
            return False
        return True

    def active_volunteer_count(self):
        return self.participations.filter(
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER
        ).exclude(
            volunteer_status=CsrParticipation.VolunteerStatus.WITHDRAWN
        ).count()


class CsrParticipation(models.Model):
    class ParticipationType(models.TextChoices):
        DONATION = "donation", "Donation"
        FUNDRAISING = "fundraising", "Fundraising"
        VOLUNTEER = "volunteer", "Volunteer"

    class PaymentStatus(models.TextChoices):
        INITIATED = "initiated", "Initiated"
        PENDING = "pending", "Pending"
        SUCCESS = "success", "Success"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        REFUNDED = "refunded", "Refunded"

    class VolunteerStatus(models.TextChoices):
        REGISTERED = "registered", "Registered"
        CONFIRMED = "confirmed", "Confirmed"
        WITHDRAWN = "withdrawn", "Withdrawn"
        COMPLETED = "completed", "Completed"

    class AttendanceStatus(models.TextChoices):
        NOT_MARKED = "not_marked", "Not marked"
        ATTENDED = "attended", "Attended"
        NO_SHOW = "no_show", "No show"
        EXCUSED = "excused", "Excused"

    initiative = models.ForeignKey(
        CsrInitiative,
        on_delete=models.CASCADE,
        related_name="participations",
    )
    user = models.ForeignKey(
        Profile,
        on_delete=models.CASCADE,
        related_name="csr_participations",
    )
    participation_type = models.CharField(
        max_length=20,
        choices=ParticipationType.choices,
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        blank=True,
        null=True,
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        blank=True,
        null=True,
    )
    volunteer_status = models.CharField(
        max_length=20,
        choices=VolunteerStatus.choices,
        blank=True,
        null=True,
    )
    attendance_status = models.CharField(
        max_length=20,
        choices=AttendanceStatus.choices,
        blank=True,
        null=True,
    )
    payment_provider = models.CharField(max_length=40, blank=True)
    payment_session_id = models.CharField(
        max_length=120,
        blank=True,
        null=True,
        unique=True,
    )
    transaction_reference = models.CharField(max_length=120, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_csrparticipation"
        indexes = [
            models.Index(fields=["initiative", "participation_type"]),
            models.Index(fields=["user", "created_at"]),
            models.Index(fields=["payment_status"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["initiative", "user", "participation_type"],
                condition=Q(
                    participation_type="volunteer",
                ),
                name="unique_csr_volunteer_participation",
            )
        ]


class CsrDonation(models.Model):
    """
    Legacy model retained for backward compatibility and historical data access.
    New logic should use CsrParticipation.
    """

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        REFUNDED = "refunded", "Refunded"

    initiative = models.ForeignKey(
        CsrInitiative, on_delete=models.CASCADE, related_name="donations"
    )
    donor = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_donations"
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_csrdonation"


class CsrVolunteerSignup(models.Model):
    """
    Legacy model retained for backward compatibility and historical data access.
    New logic should use CsrParticipation.
    """

    class Status(models.TextChoices):
        SIGNED_UP = "signed_up", "Signed Up"
        CANCELED = "canceled", "Canceled"
        ATTENDED = "attended", "Attended"

    initiative = models.ForeignKey(
        CsrInitiative, on_delete=models.CASCADE, related_name="volunteer_signups"
    )
    volunteer = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_volunteer_signups"
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.SIGNED_UP
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_csrvolunteersignup"
        constraints = [
            models.UniqueConstraint(
                fields=["initiative", "volunteer"],
                name="unique_csr_volunteer_signup",
            )
        ]
