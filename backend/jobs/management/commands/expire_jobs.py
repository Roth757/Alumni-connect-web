from django.core.management.base import BaseCommand

from jobs.models import JobPost


class Command(BaseCommand):
    help = "Mark approved job posts as expired when expires_at has passed."

    def handle(self, *args, **options):
        updated = JobPost.objects.expire_due()
        self.stdout.write(self.style.SUCCESS(f"Expired {updated} job post(s)."))
