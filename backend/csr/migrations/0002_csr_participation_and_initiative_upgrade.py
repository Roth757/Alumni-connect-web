from decimal import Decimal

import django.db.models.deletion
from django.db import migrations, models
from django.db.models import Sum


def forwards_populate_csr_participation(apps, schema_editor):
    CsrInitiative = apps.get_model("csr", "CsrInitiative")
    CsrDonation = apps.get_model("csr", "CsrDonation")
    CsrVolunteerSignup = apps.get_model("csr", "CsrVolunteerSignup")
    CsrParticipation = apps.get_model("csr", "CsrParticipation")

    CsrInitiative.objects.filter(status="active").update(status="published")
    CsrInitiative.objects.filter(status="canceled").update(status="cancelled")

    donation_initiative_ids = set(
        CsrDonation.objects.values_list("initiative_id", flat=True).distinct()
    )
    volunteer_initiative_ids = set(
        CsrVolunteerSignup.objects.values_list("initiative_id", flat=True).distinct()
    )
    volunteer_only_initiatives = volunteer_initiative_ids - donation_initiative_ids
    if volunteer_only_initiatives:
        CsrInitiative.objects.filter(id__in=volunteer_only_initiatives).update(
            category="volunteer"
        )

    payment_status_map = {
        "pending": "pending",
        "paid": "success",
        "refunded": "refunded",
    }
    for donation in CsrDonation.objects.all().iterator():
        CsrParticipation.objects.create(
            initiative_id=donation.initiative_id,
            user_id=donation.donor_id,
            participation_type="donation",
            amount=donation.amount,
            payment_status=payment_status_map.get(donation.status, "pending"),
            created_at=donation.created_at,
            updated_at=donation.created_at,
        )

    volunteer_status_map = {
        "signed_up": "registered",
        "canceled": "withdrawn",
        "attended": "completed",
    }
    attendance_status_map = {
        "signed_up": "not_marked",
        "canceled": "excused",
        "attended": "attended",
    }
    for signup in CsrVolunteerSignup.objects.all().iterator():
        CsrParticipation.objects.get_or_create(
            initiative_id=signup.initiative_id,
            user_id=signup.volunteer_id,
            participation_type="volunteer",
            defaults={
                "volunteer_status": volunteer_status_map.get(
                    signup.status, "registered"
                ),
                "attendance_status": attendance_status_map.get(
                    signup.status, "not_marked"
                ),
                "created_at": signup.created_at,
                "updated_at": signup.created_at,
            },
        )

    totals = {
        row["initiative_id"]: row["total"] or Decimal("0.00")
        for row in CsrParticipation.objects.filter(
            participation_type__in=["donation", "fundraising"],
            payment_status="success",
        )
        .values("initiative_id")
        .annotate(total=Sum("amount"))
    }
    for initiative in CsrInitiative.objects.all().only("id").iterator():
        CsrInitiative.objects.filter(id=initiative.id).update(
            amount_raised=totals.get(initiative.id, Decimal("0.00"))
        )


class Migration(migrations.Migration):
    dependencies = [
        ("csr", "0001_initial"),
    ]

    operations = [
        migrations.RenameField(
            model_name="csrinitiative",
            old_name="goal_amount",
            new_name="funding_goal",
        ),
        migrations.RenameField(
            model_name="csrinitiative",
            old_name="starts_on",
            new_name="start_date",
        ),
        migrations.RenameField(
            model_name="csrinitiative",
            old_name="ends_on",
            new_name="end_date",
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="amount_raised",
            field=models.DecimalField(
                decimal_places=2,
                default=Decimal("0.00"),
                max_digits=12,
            ),
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="category",
            field=models.CharField(
                choices=[
                    ("donation", "Donation"),
                    ("fundraising", "Fundraising"),
                    ("volunteer", "Volunteer"),
                ],
                default="donation",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="cover_image",
            field=models.URLField(blank=True, default=""),
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="location",
            field=models.CharField(blank=True, default="", max_length=200),
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="max_participants",
            field=models.PositiveIntegerField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="csrinitiative",
            name="objective",
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name="csrinitiative",
            name="status",
            field=models.CharField(
                choices=[
                    ("draft", "Draft"),
                    ("published", "Published"),
                    ("closed", "Closed"),
                    ("completed", "Completed"),
                    ("cancelled", "Cancelled"),
                ],
                default="draft",
                max_length=20,
            ),
        ),
        migrations.CreateModel(
            name="CsrParticipation",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "participation_type",
                    models.CharField(
                        choices=[
                            ("donation", "Donation"),
                            ("fundraising", "Fundraising"),
                            ("volunteer", "Volunteer"),
                        ],
                        max_length=20,
                    ),
                ),
                (
                    "amount",
                    models.DecimalField(
                        blank=True,
                        decimal_places=2,
                        max_digits=12,
                        null=True,
                    ),
                ),
                (
                    "payment_status",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("initiated", "Initiated"),
                            ("pending", "Pending"),
                            ("success", "Success"),
                            ("failed", "Failed"),
                            ("cancelled", "Cancelled"),
                            ("refunded", "Refunded"),
                        ],
                        max_length=20,
                        null=True,
                    ),
                ),
                (
                    "volunteer_status",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("registered", "Registered"),
                            ("confirmed", "Confirmed"),
                            ("withdrawn", "Withdrawn"),
                            ("completed", "Completed"),
                        ],
                        max_length=20,
                        null=True,
                    ),
                ),
                (
                    "attendance_status",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("not_marked", "Not marked"),
                            ("attended", "Attended"),
                            ("no_show", "No show"),
                            ("excused", "Excused"),
                        ],
                        max_length=20,
                        null=True,
                    ),
                ),
                ("payment_provider", models.CharField(blank=True, max_length=40)),
                (
                    "payment_session_id",
                    models.CharField(
                        blank=True,
                        max_length=120,
                        null=True,
                        unique=True,
                    ),
                ),
                ("transaction_reference", models.CharField(blank=True, max_length=120)),
                ("notes", models.TextField(blank=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "initiative",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="participations",
                        to="csr.csrinitiative",
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="csr_participations",
                        to="user.profile",
                    ),
                ),
            ],
            options={
                "db_table": "api_csrparticipation",
            },
        ),
        migrations.RunPython(
            forwards_populate_csr_participation,
            migrations.RunPython.noop,
        ),
        migrations.AddIndex(
            model_name="csrinitiative",
            index=models.Index(
                fields=["category", "status"],
                name="api_csr_cat_status_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="csrinitiative",
            index=models.Index(
                fields=["start_date", "end_date"],
                name="api_csr_date_range_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="csrparticipation",
            index=models.Index(
                fields=["initiative", "participation_type"],
                name="api_csr_part_init_type_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="csrparticipation",
            index=models.Index(
                fields=["user", "created_at"],
                name="api_csr_part_user_created_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="csrparticipation",
            index=models.Index(
                fields=["payment_status"],
                name="api_csr_part_pay_status_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="csrparticipation",
            constraint=models.UniqueConstraint(
                condition=models.Q(participation_type="volunteer"),
                fields=("initiative", "user", "participation_type"),
                name="unique_csr_volunteer_participation",
            ),
        ),
    ]
