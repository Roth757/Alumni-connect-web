from django.db import migrations, models


def migrate_employers_to_staff(apps, schema_editor):
    Profile = apps.get_model("user", "Profile")
    Profile.objects.filter(role="employer").update(role="staff")


class Migration(migrations.Migration):
    dependencies = [
        ("user", "0003_profile_media_urls"),
    ]

    operations = [
        migrations.RunPython(migrate_employers_to_staff, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="profile",
            name="role",
            field=models.CharField(
                choices=[
                    ("alumni", "Alumni"),
                    ("student", "Student"),
                    ("staff", "Faculty/Staff"),
                    ("admin", "Admin"),
                    ("moderator", "Moderator"),
                ],
                default="student",
                max_length=20,
            ),
        ),
    ]
