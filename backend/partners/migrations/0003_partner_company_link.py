import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        (
            "jobs",
            "0004_rename_api_company_name_97eaf1_idx_api_company_name_35e8e7_idx_and_more",
        ),
        ("partners", "0002_partner_status_and_discount_values"),
    ]

    operations = [
        migrations.AddField(
            model_name="partner",
            name="company",
            field=models.OneToOneField(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="discount_partner",
                to="jobs.company",
            ),
        ),
    ]
