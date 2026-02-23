from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("user", "0005_profile_media_versions"),
    ]

    operations = [
        migrations.AddField(
            model_name="profile",
            name="google_subject",
            field=models.CharField(blank=True, max_length=255, null=True, unique=True),
        ),
    ]
