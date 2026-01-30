from django.db.models import Q
from rest_framework.exceptions import PermissionDenied, ValidationError

from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator

from .models import MentorProfile, MentorshipFeedback, MentorshipRequest
from .serializers import (
    MentorProfileSerializer,
    MentorshipFeedbackSerializer,
    MentorshipRequestSerializer,
)


class MentorProfileViewSet(ApprovedModelViewSet):
    serializer_class = MentorProfileSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorProfile.objects.select_related("profile__user")
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(Q(is_active=True) | Q(profile=profile)).order_by(
                "-created_at"
            )
        return MentorProfile.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        if MentorProfile.objects.filter(profile=profile).exists():
            raise ValidationError("Mentor profile already exists.")
        serializer.save(profile=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and serializer.instance.profile != profile:
            raise PermissionDenied("Cannot update this mentor profile.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_admin_or_moderator(profile) and instance.profile != profile:
            raise PermissionDenied("Cannot delete this mentor profile.")
        instance.delete()


class MentorshipRequestViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipRequestSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipRequest.objects.select_related(
            "mentor__profile__user", "mentee__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(mentee=profile) | Q(mentor__profile=profile)
            ).order_by("-created_at")
        return MentorshipRequest.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        mentor = serializer.validated_data.get("mentor")
        if mentor and not mentor.is_active:
            raise ValidationError("Mentor is not active.")
        serializer.save(mentee=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        mentorship = serializer.instance
        if is_admin_or_moderator(profile) or mentorship.mentor.profile == profile:
            serializer.save()
            return
        raise PermissionDenied("Cannot update this mentorship request.")

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if is_admin_or_moderator(profile):
            instance.delete()
            return
        if instance.mentee == profile and instance.status == MentorshipRequest.Status.PENDING:
            instance.delete()
            return
        raise PermissionDenied("Cannot delete this mentorship request.")


class MentorshipFeedbackViewSet(ApprovedModelViewSet):
    serializer_class = MentorshipFeedbackSerializer
    http_method_names = ["get", "post"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = MentorshipFeedback.objects.select_related(
            "mentorship__mentor__profile__user", "mentorship__mentee__user"
        )
        if is_admin_or_moderator(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(mentorship__mentee=profile).order_by("-created_at")
        return MentorshipFeedback.objects.none()

    def perform_create(self, serializer):
        profile = self.get_profile()
        mentorship = serializer.validated_data.get("mentorship")
        if not mentorship:
            raise ValidationError("Mentorship request is required.")
        if mentorship.mentee != profile:
            raise PermissionDenied("Only the mentee can leave feedback.")
        if mentorship.status != MentorshipRequest.Status.COMPLETED:
            raise ValidationError("Feedback requires a completed mentorship.")
        serializer.save()
