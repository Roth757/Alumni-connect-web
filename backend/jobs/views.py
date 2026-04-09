from __future__ import annotations

from pathlib import Path

from django.apps import apps
from django.conf import settings
from django.db import IntegrityError
from django.db.models import Q
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from api.viewsets_base import ApprovedModelViewSet
from events.models import Notification

from .models import Company, JobApplication, JobApplicationAttachment, JobPost
from .permissions import (
    can_delete_any_job,
    can_post_jobs,
    is_authorized_personnel,
)
from .serializers import (
    CompanySerializer,
    JobApplicationSerializer,
    JobApplicationUpdateSerializer,
    JobApplySerializer,
    JobModerationActionSerializer,
    JobPostSerializer,
)


APPLICATION_MAX_ATTACHMENTS = int(
    getattr(settings, "JOB_APPLICATION_MAX_ATTACHMENTS", 5)
)
APPLICATION_ATTACHMENT_MAX_BYTES = int(
    getattr(settings, "JOB_APPLICATION_ATTACHMENT_MAX_BYTES", 10 * 1024 * 1024)
)
APPLICATION_ALLOWED_CONTENT_TYPES = set(
    str(mime_type).strip().lower()
    for mime_type in getattr(
        settings,
        "JOB_APPLICATION_ALLOWED_MIME_TYPES",
        [
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "image/jpeg",
            "image/jpg",
            "image/png",
        ],
    )
    if str(mime_type).strip()
)
APPLICATION_ALLOWED_EXTENSIONS = set(
    (
        extension
        if extension.startswith(".")
        else f".{extension}"
    )
    for extension in (
        str(item).strip().lower()
        for item in getattr(
            settings,
            "JOB_APPLICATION_ALLOWED_EXTENSIONS",
            [".pdf", ".doc", ".docx", ".jpeg", ".jpg", ".png"],
        )
    )
    if extension
)


def sync_company_partner_record(company: Company, previous_name: str | None = None):
    Partner = apps.get_model("partners", "Partner")
    company_names = [company.name]
    if previous_name and previous_name.lower() != company.name.lower():
        company_names.append(previous_name)

    lookup = Q()
    for name in company_names:
        lookup |= Q(name__iexact=name)

    partner = Partner.objects.filter(lookup).order_by("-created_at").first()
    if not partner:
        return

    partner.sync_from_company(company)
    partner.save()


class CompanyViewSet(ApprovedModelViewSet):
    serializer_class = CompanySerializer
    http_method_names = ["get", "post", "patch", "put", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = Company.objects.select_related(
            "created_by__user",
            "reviewed_by__user",
        )
        if not is_authorized_personnel(profile):
            if not profile:
                return queryset.filter(status=Company.Status.APPROVED).order_by("name")
            queryset = queryset.filter(
                Q(status=Company.Status.APPROVED) | Q(created_by=profile)
            )

        q = self.request.query_params.get("q", "").strip()
        if q:
            queryset = queryset.filter(name__icontains=q)

        status_filter = self.request.query_params.get("status", "").strip()
        if status_filter in Company.Status.values:
            queryset = queryset.filter(status=status_filter)
        return queryset.order_by("name")

    def perform_create(self, serializer):
        profile = self.get_profile()
        if not can_post_jobs(profile):
            raise PermissionDenied("You do not have permission to create a company.")
        is_reviewer = is_authorized_personnel(profile)
        status_value = Company.Status.APPROVED if is_reviewer else Company.Status.PENDING
        company = serializer.save(
            created_by=profile,
            status=status_value,
            is_partner=is_reviewer,
            reviewed_by=profile if is_reviewer else None,
            reviewed_at=timezone.now() if is_reviewer else None,
            review_feedback="",
        )
        if company.is_partner:
            sync_company_partner_record(company)

    def perform_update(self, serializer):
        profile = self.get_profile()
        company = serializer.instance
        previous_name = company.name
        if not is_authorized_personnel(profile) and company.created_by_id != profile.id:
            raise PermissionDenied("Cannot update this company.")

        if not is_authorized_personnel(profile):
            if company.status not in {Company.Status.PENDING, Company.Status.REJECTED}:
                raise PermissionDenied("Approved companies can only be edited by moderators.")
        updated_company = serializer.save()
        sync_company_partner_record(updated_company, previous_name=previous_name)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if not is_authorized_personnel(profile) and instance.created_by_id != profile.id:
            raise PermissionDenied("Cannot delete this company.")
        instance.delete()

    @action(detail=False, methods=["get"], url_path="moderation/queue")
    def moderation_queue(self, request):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can view company moderation.")

        queryset = self.get_queryset().filter(
            status__in=[Company.Status.PENDING, Company.Status.REJECTED]
        )
        return Response(self.get_serializer(queryset, many=True).data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can approve companies.")

        company = self.get_object()
        feedback = str(request.data.get("review_feedback", "")).strip()
        company.status = Company.Status.APPROVED
        company.is_partner = True
        company.review_feedback = feedback
        company.reviewed_by = profile
        company.reviewed_at = timezone.now()
        company.save(
            update_fields=[
                "status",
                "is_partner",
                "review_feedback",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )
        sync_company_partner_record(company)
        return Response(self.get_serializer(company).data)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can reject companies.")

        feedback = str(request.data.get("review_feedback", "")).strip()
        if not feedback:
            raise ValidationError({"review_feedback": "Feedback is required."})

        company = self.get_object()
        company.status = Company.Status.REJECTED
        company.is_partner = False
        company.review_feedback = feedback
        company.reviewed_by = profile
        company.reviewed_at = timezone.now()
        company.save(
            update_fields=[
                "status",
                "is_partner",
                "review_feedback",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )
        sync_company_partner_record(company)
        return Response(self.get_serializer(company).data)


class JobPostViewSet(ApprovedModelViewSet):
    serializer_class = JobPostSerializer
    http_method_names = ["get", "post", "patch", "put", "delete"]

    def _base_queryset(self):
        return JobPost.objects.select_related(
            "posted_by_profile__user",
            "company__created_by__user",
            "reviewed_by__user",
            "company__reviewed_by__user",
        ).prefetch_related("applications__attachments")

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
            if company.status != Company.Status.APPROVED:
                raise PermissionDenied(
                    "This company is pending approval. A moderator must approve it before use."
                )

        status_value = (
            requested_status
            if requested_status in {JobPost.Status.DRAFT, JobPost.Status.PENDING}
            else JobPost.Status.PENDING
        )

        save_kwargs = {
            "status": status_value,
            "review_feedback": "",
            "reviewed_by": None,
            "reviewed_at": None,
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
            if requested_company.status != Company.Status.APPROVED:
                raise PermissionDenied(
                    "This company is pending approval. A moderator must approve it before use."
                )

        if is_authorized_personnel(profile):
            if requested_status and requested_status != job.status:
                raise ValidationError(
                    "Use moderation actions to change job status."
                )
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
        if not can_delete_any_job(profile) and not instance.is_owned_by(profile):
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

    @action(detail=False, methods=["get"], url_path="hiring")
    def hiring(self, request):
        return self.employer(request)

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
        job.reviewed_by = None
        job.reviewed_at = None
        job.save(
            update_fields=[
                "status",
                "review_feedback",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

        serializer = self.get_serializer(job)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        profile = self.get_profile()
        if not is_authorized_personnel(profile):
            raise PermissionDenied("Only authorized personnel can approve jobs.")

        serializer = JobModerationActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        feedback = str(serializer.validated_data.get("review_feedback", "")).strip()

        job = self.get_object()
        if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
            raise ValidationError(
                "Only pending or revision-requested jobs can be approved."
            )
        job.mark_approved(review_feedback=feedback, reviewed_by=profile)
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
        if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
            raise ValidationError(
                "Revision can only be requested for pending or revision-requested jobs."
            )
        now = timezone.now()
        job.status = JobPost.Status.NEEDS_REVISION
        job.review_feedback = feedback
        job.reviewed_by = profile
        job.reviewed_at = now
        job.save(
            update_fields=[
                "status",
                "review_feedback",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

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
        if job.status not in {JobPost.Status.PENDING, JobPost.Status.NEEDS_REVISION}:
            raise ValidationError(
                "Only pending or revision-requested jobs can be rejected."
            )
        now = timezone.now()
        job.status = JobPost.Status.REJECTED
        job.review_feedback = feedback
        job.reviewed_by = profile
        job.reviewed_at = now
        job.save(
            update_fields=[
                "status",
                "review_feedback",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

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

    @action(
        detail=True,
        methods=["post"],
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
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
        attachments = list(request.FILES.getlist("attachments"))
        legacy_resume = request.FILES.get("resume")
        if legacy_resume and not attachments:
            attachments = [legacy_resume]

        if not attachments:
            raise ValidationError(
                {"attachments": "Please attach at least one file for your application."}
            )
        if len(attachments) > APPLICATION_MAX_ATTACHMENTS:
            raise ValidationError(
                {
                    "attachments": (
                        f"You can upload up to {APPLICATION_MAX_ATTACHMENTS} attachments."
                    )
                }
            )

        for upload in attachments:
            if upload.size > APPLICATION_ATTACHMENT_MAX_BYTES:
                raise ValidationError(
                    {
                        "attachments": (
                            f"{upload.name} exceeds the maximum size of "
                            f"{APPLICATION_ATTACHMENT_MAX_BYTES // (1024 * 1024)}MB."
                        )
                    }
                )
            content_type = (
                str(getattr(upload, "content_type", "") or "")
                .split(";", 1)[0]
                .strip()
                .lower()
            )
            file_extension = Path(str(upload.name or "")).suffix.lower()
            if (
                content_type not in APPLICATION_ALLOWED_CONTENT_TYPES
                and file_extension not in APPLICATION_ALLOWED_EXTENSIONS
            ):
                raise ValidationError(
                    {
                        "attachments": (
                            f"{upload.name} has an unsupported file type."
                        )
                    }
                )

        try:
            application = JobApplication.objects.create(
                job_post=job,
                applicant_profile=profile,
                resume=None,
                message=serializer.validated_data.get("message", ""),
            )
        except IntegrityError:
            raise ValidationError("You have already applied to this job.")

        for upload in attachments:
            JobApplicationAttachment.objects.create(
                application=application,
                file=upload,
                original_name=str(upload.name or ""),
                content_type=str(getattr(upload, "content_type", "") or ""),
                file_size=int(getattr(upload, "size", 0) or 0),
            )

        owner_profile = job.owner_profile
        if owner_profile and owner_profile.id != application.applicant_profile_id:
            applicant_user = application.applicant_profile.user
            applicant_name = (
                f"{applicant_user.first_name} {applicant_user.last_name}".strip()
                or applicant_user.username
            )
            Notification.objects.create(
                profile=owner_profile,
                type=Notification.Type.JOB_APPLICATION_SUBMITTED,
                title=f"New application for {job.title}",
                body=f"{applicant_name} applied to your posting.",
            )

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
        ).prefetch_related(
            "attachments"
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
        ).prefetch_related("attachments")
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
        raise PermissionDenied("Only the hiring owner can update this application.")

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
            raise PermissionDenied("Only the hiring owner can contact this applicant.")

        note = str(request.data.get("note", "")).strip()
        application.status = JobApplication.Status.CONTACTED
        if note:
            application.employer_notes = note
        application.save(update_fields=["status", "employer_notes", "updated_at"])

        owner_profile = application.job_post.owner_profile
        if owner_profile:
            owner_user = owner_profile.user
            owner_name = (
                f"{owner_user.first_name} {owner_user.last_name}".strip()
                or owner_user.username
            )
            body = (
                note
                if note
                else f"{owner_name} asked you to continue the hiring conversation."
            )
            Notification.objects.create(
                profile=application.applicant_profile,
                type=Notification.Type.JOB_APPLICATION_CONTACTED,
                title=f"Hiring team contacted you about {application.job_post.title}",
                body=body,
            )

        serializer = JobApplicationSerializer(application, context={"request": request})
        return Response(serializer.data)
