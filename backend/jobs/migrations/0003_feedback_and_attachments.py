from django.db import migrations, models
import django.db.models.deletion


def backfill_company_and_application_data(apps, schema_editor):
    Company = apps.get_model("jobs", "Company")
    JobApplication = apps.get_model("jobs", "JobApplication")
    JobApplicationAttachment = apps.get_model("jobs", "JobApplicationAttachment")
    JobPost = apps.get_model("jobs", "JobPost")

    for company in Company.objects.all():
        changed = []
        if company.status != "approved":
            company.status = "approved"
            changed.append("status")
        if not company.reviewed_at:
            company.reviewed_at = company.updated_at or company.created_at
            changed.append("reviewed_at")
        if changed:
            company.save(update_fields=changed)

    for application in JobApplication.objects.exclude(resume="").exclude(
        resume__isnull=True
    ):
        file_name = str(application.resume or "")
        if not file_name:
            continue
        if JobApplicationAttachment.objects.filter(application_id=application.id).exists():
            continue
        JobApplicationAttachment.objects.create(
            application_id=application.id,
            file=file_name,
            original_name=file_name.rsplit("/", 1)[-1],
            content_type="",
            file_size=0,
        )

    for job in JobPost.objects.all():
        if job.reviewed_at:
            continue
        if job.status not in {"approved", "rejected", "needs_revision"}:
            continue
        job.reviewed_at = job.approved_at or job.updated_at or job.created_at
        job.save(update_fields=["reviewed_at"])


def noop_reverse(apps, schema_editor):
    return


class Migration(migrations.Migration):
    dependencies = [
        ("jobs", "0002_feature4_job_board"),
        ("user", "0006_profile_google_subject"),
    ]

    operations = [
        migrations.AddField(
            model_name="company",
            name="review_feedback",
            field=models.TextField(blank=True, default=""),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="company",
            name="reviewed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="company",
            name="reviewed_by",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="company_reviews",
                to="user.profile",
            ),
        ),
        migrations.AddField(
            model_name="company",
            name="status",
            field=models.CharField(
                choices=[
                    ("pending", "Pending"),
                    ("approved", "Approved"),
                    ("rejected", "Rejected"),
                ],
                default="pending",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="description_rich",
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="reviewed_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="jobpost",
            name="reviewed_by",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="job_reviews",
                to="user.profile",
            ),
        ),
        migrations.AlterField(
            model_name="jobapplication",
            name="resume",
            field=models.FileField(
                blank=True, null=True, upload_to="resumes/%Y/%m/"
            ),
        ),
        migrations.CreateModel(
            name="JobApplicationAttachment",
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
                ("file", models.FileField(upload_to="applications/%Y/%m/")),
                ("original_name", models.CharField(blank=True, max_length=255)),
                ("content_type", models.CharField(blank=True, max_length=120)),
                ("file_size", models.PositiveIntegerField(default=0)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "application",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="attachments",
                        to="jobs.jobapplication",
                    ),
                ),
            ],
            options={
                "db_table": "api_jobapplicationattachment",
            },
        ),
        migrations.AddIndex(
            model_name="company",
            index=models.Index(fields=["status"], name="api_company_status_0e24f0_idx"),
        ),
        migrations.AddIndex(
            model_name="jobapplicationattachment",
            index=models.Index(
                fields=["application", "created_at"],
                name="api_jobatt_applica_3f3ef4_idx",
            ),
        ),
        migrations.RunPython(backfill_company_and_application_data, noop_reverse),
    ]
