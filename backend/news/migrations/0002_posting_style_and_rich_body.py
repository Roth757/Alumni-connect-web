from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("news", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="newspost",
            name="body_rich",
            field=models.JSONField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="newspost",
            name="posting_style",
            field=models.CharField(
                choices=[
                    ("event", "Event"),
                    ("feed", "Feed"),
                    ("news", "News"),
                ],
                default="news",
                max_length=20,
            ),
        ),
        migrations.AddIndex(
            model_name="newspost",
            index=models.Index(
                fields=["posting_style", "status", "-published_at"],
                name="api_newspost_style_95a95c_idx",
            ),
        ),
    ]
