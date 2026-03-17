from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("user", "0006_profile_google_subject"),
    ]

    operations = [
        migrations.CreateModel(
            name="UserSettings",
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
                ("email_notifications_enabled", models.BooleanField(default=True)),
                ("push_notifications_enabled", models.BooleanField(default=True)),
                ("event_notifications_enabled", models.BooleanField(default=True)),
                ("mentorship_notifications_enabled", models.BooleanField(default=True)),
                ("job_notifications_enabled", models.BooleanField(default=True)),
                ("csr_notifications_enabled", models.BooleanField(default=True)),
                (
                    "profile_visibility",
                    models.CharField(
                        choices=[
                            ("public", "Public"),
                            ("alumni", "Alumni only"),
                            ("private", "Private"),
                        ],
                        default="alumni",
                        max_length=20,
                    ),
                ),
                (
                    "network_visibility",
                    models.CharField(
                        choices=[
                            ("public", "Public"),
                            ("alumni", "Alumni only"),
                            ("private", "Private"),
                        ],
                        default="alumni",
                        max_length=20,
                    ),
                ),
                (
                    "activity_visibility",
                    models.CharField(
                        choices=[
                            ("public", "Public"),
                            ("alumni", "Alumni only"),
                            ("private", "Private"),
                        ],
                        default="alumni",
                        max_length=20,
                    ),
                ),
                ("allow_connection_requests", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user",
                    models.OneToOneField(
                        on_delete=models.deletion.CASCADE,
                        related_name="account_settings",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "api_usersettings",
            },
        ),
        migrations.AddIndex(
            model_name="usersettings",
            index=models.Index(fields=["updated_at"], name="api_userset_updated_8f0fc1_idx"),
        ),
        migrations.CreateModel(
            name="UserActivityLog",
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
                    "activity_type",
                    models.CharField(
                        choices=[
                            ("login", "Login"),
                            ("profile_updated", "Profile updated"),
                            ("settings_updated", "Settings updated"),
                            ("connection_sent", "Connection sent"),
                            ("connection_received", "Connection received"),
                            ("connection_accepted", "Connection accepted"),
                            ("mentorship_started", "Mentorship started"),
                            ("job_application_submitted", "Job application submitted"),
                            ("event_registered", "Event registered"),
                            ("csr_joined", "CSR joined"),
                        ],
                        max_length=40,
                    ),
                ),
                ("description", models.CharField(max_length=255)),
                ("metadata", models.JSONField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=models.deletion.CASCADE,
                        related_name="activity_logs",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "api_useractivitylog",
            },
        ),
        migrations.AddIndex(
            model_name="useractivitylog",
            index=models.Index(
                fields=["user", "created_at"],
                name="api_useract_user_id_1b141d_idx",
            ),
        ),
        migrations.AddIndex(
            model_name="useractivitylog",
            index=models.Index(
                fields=["activity_type", "created_at"],
                name="api_useract_activit_607f44_idx",
            ),
        ),
    ]
