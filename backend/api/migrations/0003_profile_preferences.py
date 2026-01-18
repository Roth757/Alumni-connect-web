from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0002_core_models"),
    ]

    operations = [
        migrations.AddField(
            model_name="profile",
            name="directory_visibility",
            field=models.CharField(
                choices=[
                    ("public", "Public"),
                    ("alumni", "Alumni only"),
                    ("private", "Private"),
                ],
                default="alumni",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="profile",
            name="share_email",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="profile",
            name="share_phone",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="profile",
            name="allow_messages",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="profile",
            name="notify_email",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="profile",
            name="notify_sms",
            field=models.BooleanField(default=False),
        ),
        migrations.AddField(
            model_name="profile",
            name="notify_in_app",
            field=models.BooleanField(default=True),
        ),
        migrations.AddField(
            model_name="profile",
            name="terms_accepted_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="profile",
            name="privacy_policy_accepted_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
