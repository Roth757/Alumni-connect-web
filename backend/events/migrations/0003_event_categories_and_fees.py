from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("events", "0002_notification_job_types"),
    ]

    operations = [
        migrations.AddField(
            model_name="event",
            name="category",
            field=models.CharField(
                choices=[
                    ("general", "General"),
                    ("reunion", "Reunion"),
                    ("networking", "Networking"),
                    ("workshop", "Workshop"),
                ],
                default="general",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="event",
            name="description_rich",
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="event",
            name="registration_currency",
            field=models.CharField(default="USD", max_length=3),
        ),
        migrations.AddField(
            model_name="event",
            name="registration_fee",
            field=models.DecimalField(decimal_places=2, default=0, max_digits=10),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["start_at", "status"], name="api_event_start_7de9f3_idx"),
        ),
        migrations.AddIndex(
            model_name="event",
            index=models.Index(fields=["category"], name="api_event_category_d72344_idx"),
        ),
    ]
