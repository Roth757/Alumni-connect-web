from django.utils import timezone
from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import JobApplication, JobPost


class JobPostSerializer(serializers.ModelSerializer):
    employer_detail = serializers.SerializerMethodField()
    application_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    is_open = serializers.SerializerMethodField()

    class Meta:
        model = JobPost
        fields = (
            "id",
            "employer",
            "employer_detail",
            "title",
            "company",
            "location",
            "description",
            "status",
            "expires_at",
            "application_count",
            "has_applied",
            "is_open",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("employer", "created_at", "updated_at")

    def get_employer_detail(self, obj):
        return ProfileSerializer(obj.employer, context=self.context).data

    def get_application_count(self, obj):
        return obj.applications.count()

    def get_has_applied(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.applications.filter(applicant=profile).exists()

    def get_is_open(self, obj):
        if obj.status != JobPost.Status.APPROVED:
            return False
        if obj.expires_at and obj.expires_at <= timezone.now():
            return False
        return True


class JobApplicationSerializer(serializers.ModelSerializer):
    job_detail = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = (
            "id",
            "job",
            "job_detail",
            "applicant",
            "resume",
            "cover_letter",
            "status",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("applicant", "created_at", "updated_at")

    def get_job_detail(self, obj):
        return JobPostSerializer(obj.job, context=self.context).data
