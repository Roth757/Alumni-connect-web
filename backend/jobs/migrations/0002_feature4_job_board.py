from datetime import timedelta

import django.db.models.deletion
from django.db import migrations, models
from django.db.models import Q
from django.utils import timezone


def migrate_feature4_data(apps, schema_editor):
    JobPost = apps.get_model("jobs", "JobPost")
    JobApplication = apps.get_model("jobs", "JobApplication")

    now = timezone.now()

    for job in JobPost.objects.all():
        changed = []

        if job.status == "closed":
            job.status = "filled"
            changed.append("status")

        if job.status == "approved":
            if not job.approved_at:
                job.approved_at = job.created_at or now
                changed.append("approved_at")
            if not job.published_at:
                job.published_at = job.created_at or now
                changed.append("published_at")
            if not job.expires_at:
                anchor = job.published_at or job.created_at or now
                job.expires_at = anchor + timedelta(days=60)
                changed.append("expires_at")

        if job.status == "filled" and not job.filled_at:
            job.filled_at = job.updated_at or job.created_at or now
            changed.append("filled_at")

        if job.review_feedback is None:
            job.review_feedback = ""
            changed.append("review_feedback")

        if changed:
            job.save(update_fields=changed)

    application_status_map = {
        "reviewing": "viewed",
        "accepted": "hired",
        "withdrawn": "rejected",
    }

    for application in JobApplication.objects.all():
        changed = []
        mapped_status = application_status_map.get(application.status)
        if mapped_status and mapped_status != application.status:
            application.status = mapped_status
            changed.append("status")

        if application.message is None:
            application.message = ""
            changed.append("message")

        if application.employer_notes is None:
            application.employer_notes = ""
            changed.append("employer_notes")

        if changed:
            application.save(update_fields=changed)


def noop_reverse(apps, schema_editor):
    return


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0001_initial"),
        ("user", "0006_profile_google_subject"),
    ]

    operations = [
        migrations.CreateModel(
            name="Company",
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
                ("name", models.CharField(max_length=200)),
                ("website", models.URLField(blank=True)),
                ("logo", models.URLField(blank=True)),
                ("contact_email", models.EmailField(max_length=254)),
                ("is_partner", models.BooleanField(default=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "created_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="companies_created",
                        to="user.profile",
                    ),
                ),
            ],
            options={
                "db_table": "api_company",
            },
        ),
        migrations.RenameField(
            model_name="jobpost",
            old_name="employer",
            new_name="posted_by_profile",
        ),
        migrations.RenameField(
            model_name="jobpost",
            old_name="company",
            new_name="company_name",
        ),
        migrations.AddField(
            model_name="jobpost",
            name="application_deadline",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="approved_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="company",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="job_posts",
                to="jobs.company",
            ),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="contact_email",
            field=models.EmailField(blank=True, max_length=254),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="expired_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="filled_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="job_type",
            field=models.CharField(
                choices=[
                    ("full_time", "Full-time"),
                    ("part_time", "Part-time"),
                    ("internship", "Internship"),
                ],
                default="full_time",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="published_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="review_feedback",
            field=models.TextField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="jobpost",
            name="status",
            field=models.CharField(
                choices=[
                    ("draft", "Draft"),
                    ("pending", "Pending"),
                    ("needs_revision", "Needs revision"),
                    ("approved", "Approved"),
                    ("rejected", "Rejected"),
                    ("filled", "Filled"),
                    ("expired", "Expired"),
                ],
                default="pending",
                max_length=20,
            ),
        ),
        migrations.AlterField(
            model_name="jobpost",
            name="location",
            field=models.CharField(max_length=200),
        ),
        migrations.RemoveConstraint(
            model_name="jobapplication",
            name="unique_job_application",
        ),
        migrations.RenameField(
            model_name="jobapplication",
            old_name="applicant",
            new_name="applicant_profile",
        ),
        migrations.RenameField(
            model_name="jobapplication",
            old_name="cover_letter",
            new_name="message",
        ),
        migrations.RenameField(
            model_name="jobapplication",
            old_name="job",
            new_name="job_post",
        ),
        migrations.AddField(
            model_name="jobapplication",
            name="employer_notes",
            field=models.TextField(blank=True),
        ),
        migrations.AlterField(
            model_name="jobapplication",
            name="status",
            field=models.CharField(
                choices=[
                    ("submitted", "Submitted"),
                    ("viewed", "Viewed"),
                    ("contacted", "Contacted"),
                    ("rejected", "Rejected"),
                    ("hired", "Hired"),
                ],
                default="submitted",
                max_length=20,
            ),
        ),
        migrations.RunPython(migrate_feature4_data, noop_reverse),
        migrations.AddConstraint(
            model_name="jobapplication",
            constraint=models.UniqueConstraint(
                fields=("job_post", "applicant_profile"),
                name="unique_job_application",
            ),
        ),
        migrations.AddIndex(
            model_name="company",
            index=models.Index(fields=["name"], name="api_company_name_97eaf1_idx"),
        ),
        migrations.AddIndex(
            model_name="company",
            index=models.Index(
                fields=["is_partner"],
                name="api_company_partner_93e4d0",
            ),
        ),
        migrations.AddIndex(
            model_name="jobpost",
            index=models.Index(
                fields=["status", "expires_at"],
                name="api_jobpost_status_88e182_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="jobpost",
            index=models.Index(fields=["job_type"], name="api_jobpost_job_typ_e01d94_idx"),
        ),
        migrations.AddIndex(
            model_name="jobpost",
            index=models.Index(
                fields=["application_deadline"],
                name="api_jobpost_applica_7460b7_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="jobpost",
            constraint=models.CheckConstraint(
                check=(
                    Q(posted_by_profile__isnull=False, company__isnull=True)
                    | Q(posted_by_profile__isnull=True, company__isnull=False)
                ),
                name="jobpost_exactly_one_owner",
            ),
        ),
        migrations.AddIndex(
            model_name="jobapplication",
            index=models.Index(
                fields=["job_post", "status"],
                name="api_jobapp_jobstat_18cfdf",
            ),
        ),
        migrations.AddIndex(
            model_name="jobapplication",
            index=models.Index(
                fields=["applicant_profile"],
                name="api_jobapp_app_1c4c5d_idx",
            ),
        ),
    ]
