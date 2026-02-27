from __future__ import annotations

from django.db import IntegrityError
from django.db.models import Q
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from api.viewsets_base import ApprovedModelViewSet

from .models import Company, JobApplication, JobPost
from .permissions import can_post_jobs, is_authorized_personnel
from .serializers import (
    CompanySerializer,
    JobApplicationSerializer,
    JobApplicationUpdateSerializer,
    JobApplySerializer,
    JobModerationActionSerializer,
    JobPostSerializer,
)


class CompanyViewSet(ApprovedModelViewSet):
    serializer_class = CompanySerializer
    http_method_names = ["get", "post", "patch", "put", "delete"]

    def get_queryset(self):
        queryset = Company.objects.select_related("created_by__user")
        q = self.request.query_params.get("q", "").strip()
        if q:
            queryset = queryset.filter(name__icontains=q)
        return queryset.order_by("name")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not can_post_jobs(profile):
            raise PermissionDenied("You do not have permission to create a company.")
        serializer.save(created_by=profile)

    def perform_update(self, serializer):
        profile = self.get_profile()
        company = serializer.instance
        if not is_authorized_personnel(profile) and company.created_by_id != profile.id:
            raise PermissionDenied("Cannot update this company.")
        serializer.save()

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_authorized_personnel(profile) and instance.created_by_id != profile.id:
            raise PermissionDenied("Cannot delete this company.")
        instance.delete()


class JobPostViewSet(ApprovedModelViewSet):
    serializer_class = JobPostSerializer
    http_method_names = ["get", "post", "patch", "put", "delete"]

    def _base_queryset(self):
        return JobPost.objects.select_related(
            "posted_by_profile__user",
            "company__created_by__user",
        ).prefetch_related("applications")

    def _apply_filters(self, queryset):
        job_type = self.request.query_params.get("job_type", "").strip()
        location = self.request.query_params.get("location", "").strip()
        company = self.request.query_params.get("company", "").strip()
        query = self.request.query_params.get("q", "").strip()

        if job_type:
            queryset = queryset.filter(job_type=job_type)
        if location:
            queryset = queryset.filter(location__icontains=location)
        if company:
            company_filter = Q(company_name__icontains=company) | Q(
                company__name__icontains=company
            )
            if company.isdigit():
                company_filter = company_filter | Q(company_id=int(company))
            queryset = queryset.filter(company_filter)
        if query:
            queryset = queryset.filter(
                Q(title__icontains=query)
                | Q(description__icontains=query)
                | Q(company_name__icontains=query)
                | Q(company__name__icontains=query)
            )

        return queryset

    def get_queryset(self):
        JobPost.objects.expire_due()

        profile = self.get_profile()
        queryset = self._base_queryset()

        if self.action == "list":
            queryset = queryset.live()
            queryset = self._apply_filters(queryset)
            return queryset.order_by("-published_at", "-created_at")

        if self.action == "retrieve":
            if is_authorized_personnel(profile):
                return queryset.order_by("-created_at")
            if profile:
                return queryset.filter(
                    Q(status=JobPost.Status.APPROVED)
                    | Q(posted_by_profile=profile)
                    | Q(company__created_by=profile)
                ).order_by("-created_at")
            return queryset.live().order_by("-published_at", "-created_at")

        return queryset.order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not can_post_jobs(profile):
            raise PermissionDenied("Only approved alumni and staff can post jobs.")

        requested_status = serializer.validated_data.get("status", JobPost.Status.PENDING)
        company = serializer.validated_data.get("company")

        if company and not is_authorized_personnel(profile):
            if company.created_by_id != profile.id:
                raise PermissionDenied("You can only post jobs for companies you created.")

        if is_authorized_personnel(profile):
            allowed = {
                JobPost.Status.DRAFT,
                JobPost.Status.PENDING,
                JobPost.Status.APPROVED,
            }
            status_value = requested_status if requested_status in allowed else JobPost.Status.PENDING
        else:
            status_value = (
                requested_status
                if requested_status in {JobPost.Status.DRAFT, JobPost.Status.PENDING}
                else JobPost.Status.PENDING
            )

        save_kwargs = {
            "status": status_value,
            "review_feedback": "",
        }
        if company:
            save_kwargs.update(
                {
                    "company": company,
                    "posted_by_profile": None,
                    "company_name": company.name,
                }
            )
        else:
            save_kwargs.update({"posted_by_profile": profile, "company": None})

        serializer.save(**save_kwargs)

    def perform_update(self, serializer):
        profile = self.get_profile()
        job = serializer.instance

        requested_company = serializer.validated_data.get("company", job.company)
        requested_status = serializer.validated_data.get("status")

        if requested_company and not is_authorized_personnel(profile):
            if requested_company.created_by_id != profile.id:
                raise PermissionDenied("You can only attach companies you created.")

        if is_authorized_personnel(profile):
            save_kwargs = {}
            if requested_company:
                save_kwargs["posted_by_profile"] = None
                save_kwargs["company_name"] = requested_company.name
            elif "company" in serializer.validated_data:
                save_kwargs["company"] = None
                save_kwargs["posted_by_profile"] = profile
            serializer.save(**save_kwargs)
            return

        if not job.is_owned_by(profile):
            raise PermissionDenied("Cannot update this job.")

        if job.status not in {
            JobPost.Status.DRAFT,
            JobPost.Status.NEEDS_REVISION,
            JobPost.Status.PENDING,
        }:
            raise PermissionDenied("Only draft, pending, or revision jobs can be edited.")

        if requested_status and requested_status not in {
            JobPost.Status.DRAFT,
            JobPost.Status.PENDING,
            JobPost.Status.NEEDS_REVISION,
        }:
            raise ValidationError("Invalid status update.")

        save_kwargs = {}
        if requested_company:
            save_kwargs["posted_by_profile"] = None
            save_kwargs["company_name"] = requested_company.name
        elif "company" in serializer.validated_data:
            save_kwargs["company"] = None
            save_kwargs["posted_by_profile"] = profile

        serializer.save(**save_kwargs)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_authorized_personnel(profile) and not instance.is_owned_by(profile):
            raise PermissionDenied("Cannot delete this job.")
        instance.delete()

    @action(detail=False, methods=["get"], url_path="moderation/queue")
    def moderation_queue(self, request):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can view moderation queue.")

        queryset = self._base_queryset().filter(
            status__in=[JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION]
        )
        status_filter = request.query_params.get("status", "").strip()
        if status_filter in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
            queryset = queryset.filter(status=status_filter)

        serializer = self.get_serializer(queryset.order_by("-created_at"), many=True)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="employer")
    def employer(self, request):
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile required.")

        queryset = self._base_queryset().filter(
            Q(posted_by_profile=profile) | Q(company__created_by=profile)
        )
        serializer = self.get_serializer(queryset.order_by("-created_at"), many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        profile = self.get_profile()
        job = self.get_object()
        if not job.is_owned_by(profile) and not is_authorized_personnel(profile):
            raise PermissionDenied("Cannot submit this job.")
        if job.status not in {JobPost.Status.DRAFT, JobPost.Status.NEEDS_REVISION}:
            raise ValidationError("Only draft or revision-requested jobs can be submitted.")

        job.status = JobPost.Status.PENDING
        job.review_feedback = ""
        job.save(update_fields=["status", "review_feedback", "updated_at"])

        serializer = self.get_serializer(job)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can approve jobs.")

        job = self.get_object()
        job.mark_approved()
        serializer = self.get_serializer(job)
        return Response(serializer.data)

    @action(detail=True, methods=["post"], url_path="request-revision")
    def request_revision(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can request revision.")

        serializer = JobModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        feedback = serializer.validated_data.get("review_feedback")
        if not feedback:
            raise ValidationError({"review_feedback": "Feedback is required."})

        job = self.get_object()
        job.status = JobPost.Status.NEEDS_REVISION
        job.review_feedback = feedback
        job.save(update_fields=["status", "review_feedback", "updated_at"])

        return Response(self.get_serializer(job).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can reject jobs.")

        serializer = JobModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        feedback = serializer.validated_data.get("review_feedback")
        if not feedback:
            raise ValidationError({"review_feedback": "Feedback is required."})

        job = self.get_object()
        job.status = JobPost.Status.REJECTED
        job.review_feedback = feedback
        job.save(update_fields=["status", "review_feedback", "updated_at"])

        return Response(self.get_serializer(job).data)

    @action(detail=True, methods=["post"], url_path="mark-filled")
    def mark_filled(self, request, pk=None):
        profile = self.get_profile()
        job = self.get_object()
        if not job.is_owned_by(profile) and not is_authorized_personnel(profile):
            raise PermissionDenied("Only the job owner can mark this job as filled.")
        if job.status != JobPost.Status.APPROVED:
            raise ValidationError("Only approved jobs can be marked as filled.")

        job.mark_filled()
        return Response(self.get_serializer(job).data)

    @action(detail=True, methods=["post"])
    def apply(self, request, pk=None):
        profile = self.get_profile()
        if not profile:
            raise PermissionDenied("Profile required.")

        job = self.get_object()
        job.refresh_expiry_status()

        if job.is_owned_by(profile):
            raise PermissionDenied("You cannot apply to your own job post.")

        if not job.can_accept_applications():
            raise PermissionDenied("This job is not accepting applications.")

        serializer = JobApplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            application = JobApplication.objects.create(
                job_post=job,
                applicant_profile=profile,
                resume=serializer.validated_data["resume"],
                message=serializer.validated_data.get("message", ""),
            )
        except IntegrityError:
            raise ValidationError("You have already applied to this job.")

        output = JobApplicationSerializer(application, context={"request": request})
        return Response(output.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def applications(self, request, pk=None):
        profile = self.get_profile()
        job = self.get_object()
        if not job.is_owned_by(profile) and not is_authorized_personnel(profile):
            raise PermissionDenied("Only the owner can view applications for this job.")

        queryset = job.applications.select_related(
            "job_post__company__created_by__user",
            "job_post__posted_by_profile__user",
            "applicant_profile__user",
        ).order_by("-created_at")

        serializer = JobApplicationSerializer(
            queryset,
            many=True,
            context={"request": request},
        )
        return Response(serializer.data)


class JobApplicationViewSet(ApprovedModelViewSet):
    serializer_class = JobApplicationSerializer
    http_method_names = ["get", "patch", "post"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = JobApplication.objects.select_related(
            "job_post",
            "job_post__posted_by_profile__user",
            "job_post__company__created_by__user",
            "applicant_profile__user",
        )
        if is_authorized_personnel(profile):
            return queryset.order_by("-created_at")
        if profile:
            return queryset.filter(
                Q(applicant_profile=profile)
                | Q(job_post__posted_by_profile=profile)
                | Q(job_post__company__created_by=profile)
            ).order_by("-created_at")
        return JobApplication.objects.none()

    def create(self, request, *args, **kwargs):
        return Response(
            {"detail": "Use /jobs/{id}/apply/ to submit an application."},
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    def perform_update(self, serializer):
        profile = self.get_profile()
        application = serializer.instance
        if is_authorized_personnel(profile) or application.job_post.is_owned_by(profile):
            serializer.save()
            return
        raise PermissionDenied("Only the employer can update this application.")

    def partial_update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", True)
        instance = self.get_object()
        serializer = JobApplicationUpdateSerializer(
            instance,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        output = JobApplicationSerializer(instance, context={"request": request})
        return Response(output.data)

    @action(detail=True, methods=["post"])
    def contact(self, request, pk=None):
        profile = self.get_profile()
        application = self.get_object()
        if not application.job_post.is_owned_by(profile) and not is_authorized_personnel(profile):
            raise PermissionDenied("Only the employer can contact this applicant.")

        note = str(request.data.get("note", "")).strip()
        application.status = JobApplication.Status.CONTACTED
        if note:
            application.employer_notes = note
        application.save(update_fields=["status", "employer_notes", "updated_at"])

        serializer = JobApplicationSerializer(application, context={"request": request})
        return Response(serializer.data)
