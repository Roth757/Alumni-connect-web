from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("events", "0001_initial"),
    ]

    operations = [
        migrations.AlterField(
            model_name="notification",
            name="type",
            field=models.CharField(
                choices=[
                    ("event_created", "Event created"),
                    ("event_updated", "Event updated"),
                    ("job_application_submitted", "Job application submitted"),
                    ("job_application_contacted", "Job application contacted"),
                ],
                max_length=40,
            ),
        ),
    ]
