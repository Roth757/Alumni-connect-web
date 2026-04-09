from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("partners", "0003_partner_company_link"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="partner",
            name="company",
        ),
    ]
