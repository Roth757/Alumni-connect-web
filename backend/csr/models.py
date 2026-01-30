from django.db import models

from users.models import Profile


class CsrInitiative(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELED = "canceled", "Canceled"

    created_by = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="csr_initiatives"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    goal_amount = models.DecimalField(
        max_digits=12, decimal_places=2, blank=True, null=True
    )
    starts_on = models.DateField(blank=True, null=True)
    ends_on = models.DateField(blank=True, null=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_csrinitiative"


class CsrDonation(models.Model):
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
