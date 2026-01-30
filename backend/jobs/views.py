from django.db.models import Q
from rest_framework.exceptions import PermissionDenied, ValidationError

from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator
from users.models import Profile

from .models import JobApplication, JobPost
from .serializers import JobApplicationSerializer, JobPostSerializer


class JobPostViewSet(ApprovedModelViewSet):
    serializer_class = JobPostSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = JobPost.objects.select_related("employer__user").prefetch_related(
            "applications"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile and profile.role in {Profile.Role.ALUMNI, Profile.Role.STAFF}:
            return queryset.filter(
                Q(employer=profile) | Q(status=JobPost.Status.APPROVED)
            ).order_by("-created_at")
        return queryset.filter(status=JobPost.Status.APPROVED).order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not profile or profile.role not in {
            Profile.Role.ALUMNI,
            Profile.Role.STAFF,
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }:
            raise PermissionDenied("Only alumni or staff can submit jobs.")
        status_value = serializer.validated_data.get(
            "status", JobPost.Status.PENDING
        )
        if not is_admin_or_moderator(profile):
            status_value = JobPost.Status.PENDING
        serializer.save(employer=profile, status=status_value)

    def perform_update(self, serializer):
        profile = self.get_profile()
        job = serializer.instance
        if is_admin_or_moderator(profile):
            serializer.save()
            return
        if job.employer != profile:
            raise PermissionDenied("Cannot update this job.")
        serializer.save(status=job.status)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.employer != profile:
            raise PermissionDenied("Cannot delete this job.")
        instance.delete()


class JobApplicationViewSet(ApprovedModelViewSet):
    serializer_class = JobApplicationSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = JobApplication.objects.select_related(
            "job", "applicant__user", "job__employer__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(applicant=profile) | Q(job__employer=profile)
            ).order_by("-created_at")
        return JobApplication.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        job = serializer.validated_data.get("job")
        if not job:
            raise ValidationError("Job is required.")
        if job.status != JobPost.Status.APPROVED:
            raise PermissionDenied("Job is not open for applications.")
        serializer.save(applicant=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        application = serializer.instance
        if is_admin_or_moderator(profile) or application.job.employer == profile:
            serializer.save()
            return
        if application.applicant == profile:
            next_status = serializer.validated_data.get("status")
            if next_status == JobApplication.Status.WITHDRAWN:
                serializer.save()
                return
        raise PermissionDenied("Cannot update this application.")

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.applicant != profile:
            raise PermissionDenied("Cannot delete this application.")
        instance.delete()
