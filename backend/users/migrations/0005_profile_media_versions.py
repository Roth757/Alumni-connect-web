from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("user", "0004_remove_employer_role"),
    ]

    operations = [
        migrations.AddField(
            model_name="profile",
            name="avatar_version",
            field=models.PositiveIntegerField(default=1),
        ),
        migrations.AddField(
            model_name="profile",
            name="cover_version",
            field=models.PositiveIntegerField(default=1),
        ),
    ]
