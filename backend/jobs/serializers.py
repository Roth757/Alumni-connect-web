from __future__ import annotations

from django.utils import timezone
from rest_framework import serializers

from api.sanitizers import (
    extract_plain_text_from_rich_text,
    json_size,
    sanitize_rich_text,
)
from users.serializers import ProfileSerializer

from .models import Company, JobApplication, JobApplicationAttachment, JobPost
from .permissions import is_authorized_personnel


MAX_RICH_TEXT_SIZE = 200_000


class CompanySerializer(serializers.ModelSerializer):
    created_by_detail = serializers.SerializerMethodField()
    reviewed_by_detail = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = (
            "id",
            "name",
            "website",
            "logo",
            "contact_email",
            "is_partner",
            "status",
            "review_feedback",
            "reviewed_by",
            "reviewed_by_detail",
            "reviewed_at",
            "created_by",
            "created_by_detail",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "status",
            "review_feedback",
            "reviewed_by",
            "reviewed_by_detail",
            "reviewed_at",
            "created_by",
            "created_by_detail",
            "created_at",
            "updated_at",
        )

    def get_created_by_detail(self, obj):
        return ProfileSerializer(obj.created_by, context=self.context).data

    def get_reviewed_by_detail(self, obj):
        if not obj.reviewed_by_id:
            return None
        return ProfileSerializer(obj.reviewed_by, context=self.context).data


class JobPostSerializer(serializers.ModelSerializer):
    posted_by_profile_detail = serializers.SerializerMethodField()
    company_detail = serializers.SerializerMethodField()
    company_display = serializers.SerializerMethodField()
    application_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    is_live = serializers.SerializerMethodField()
    can_apply = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()
    effective_contact_email = serializers.SerializerMethodField()
    reviewed_by_detail = serializers.SerializerMethodField()

    class Meta:
        model = JobPost
        fields = (
            "id",
            "posted_by_profile",
            "posted_by_profile_detail",
            "company",
            "company_detail",
            "company_name",
            "company_display",
            "contact_email",
            "effective_contact_email",
            "title",
            "description",
            "description_rich",
            "job_type",
            "location",
            "application_deadline",
            "status",
            "review_feedback",
            "reviewed_by",
            "reviewed_by_detail",
            "reviewed_at",
            "approved_at",
            "published_at",
            "filled_at",
            "expired_at",
            "expires_at",
            "application_count",
            "has_applied",
            "is_live",
            "can_apply",
            "is_owner",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "company_name": {"required": False, "allow_blank": True},
            "description": {"required": False, "allow_blank": True},
            "description_rich": {"required": False, "allow_null": True},
        }
        read_only_fields = (
            "posted_by_profile",
            "posted_by_profile_detail",
            "company_detail",
            "company_display",
            "effective_contact_email",
            "reviewed_by",
            "reviewed_by_detail",
            "reviewed_at",
            "approved_at",
            "published_at",
            "filled_at",
            "expired_at",
            "application_count",
            "has_applied",
            "is_live",
            "can_apply",
            "is_owner",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        company = attrs.get("company", getattr(instance, "company", None))
        company_name = attrs.get("company_name", getattr(instance, "company_name", ""))

        if company:
            attrs["company_name"] = company.name
        elif not company_name:
            raise serializers.ValidationError(
                {"company_name": "Company name is required for alumni postings."}
            )

        if "description_rich" in attrs:
            rich_payload = sanitize_rich_text(attrs.get("description_rich"))
            if rich_payload:
                rich_size = json_size(rich_payload)
                if rich_size is None or rich_size > MAX_RICH_TEXT_SIZE:
                    raise serializers.ValidationError(
                        {"description_rich": "Description content is too large."}
                    )
            attrs["description_rich"] = rich_payload
            rich_plain = extract_plain_text_from_rich_text(rich_payload)
            if rich_plain:
                attrs["description"] = rich_plain

        description = str(
            attrs.get("description", getattr(instance, "description", "")) or ""
        ).strip()
        if not description:
            raise serializers.ValidationError(
                {"description": "Description is required."}
            )

        application_deadline = attrs.get(
            "application_deadline",
            getattr(instance, "application_deadline", None),
        )
        if application_deadline and application_deadline < timezone.localdate():
            if not instance or application_deadline != instance.application_deadline:
                raise serializers.ValidationError(
                    {"application_deadline": "Application deadline cannot be in the past."}
                )

        return attrs

    def get_posted_by_profile_detail(self, obj):
        if not obj.posted_by_profile_id:
            return None
        return ProfileSerializer(obj.posted_by_profile, context=self.context).data

    def get_company_detail(self, obj):
        if not obj.company_id:
            return None
        return CompanySerializer(obj.company, context=self.context).data

    def get_company_display(self, obj):
        return obj.company_display

    def get_application_count(self, obj):
        return obj.applications.count()

    def get_has_applied(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.applications.filter(applicant_profile=profile).exists()

    def _is_live_without_side_effect(self, obj):
        if obj.status != JobPost.Status.APPROVED:
            return False
        if obj.expires_at and obj.expires_at <= timezone.now():
            return False
        if obj.status == JobPost.Status.FILLED or obj.filled_at:
            return False
        return True

    def get_is_live(self, obj):
        return self._is_live_without_side_effect(obj)

    def get_can_apply(self, obj):
        if not self._is_live_without_side_effect(obj):
            return False
        today = timezone.localdate()
        if obj.application_deadline and obj.application_deadline < today:
            return False
        return True

    def get_is_owner(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        return obj.is_owned_by(profile)

    def get_effective_contact_email(self, obj):
        return obj.effective_contact_email

    def get_reviewed_by_detail(self, obj):
        if not obj.reviewed_by_id:
            return None
        return ProfileSerializer(obj.reviewed_by, context=self.context).data

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not (is_authorized_personnel(profile) or instance.is_owned_by(profile)):
            data.pop("review_feedback", None)
            data.pop("reviewed_by", None)
            data.pop("reviewed_by_detail", None)
            data.pop("reviewed_at", None)
        return data


class JobApplySerializer(serializers.Serializer):
    message = serializers.CharField(required=False, allow_blank=True)


class JobApplicationAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobApplicationAttachment
        fields = (
            "id",
            "file",
            "original_name",
            "content_type",
            "file_size",
            "created_at",
        )
        read_only_fields = fields


class JobApplicationSerializer(serializers.ModelSerializer):
    job_post_detail = serializers.SerializerMethodField()
    applicant_detail = serializers.SerializerMethodField()
    attachments = JobApplicationAttachmentSerializer(many=True, read_only=True)
    primary_attachment = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = (
            "id",
            "job_post",
            "job_post_detail",
            "applicant_profile",
            "applicant_detail",
            "resume",
            "attachments",
            "primary_attachment",
            "message",
            "status",
            "employer_notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "applicant_profile",
            "job_post_detail",
            "applicant_detail",
            "attachments",
            "primary_attachment",
            "created_at",
            "updated_at",
        )

    def get_job_post_detail(self, obj):
        return JobPostSerializer(obj.job_post, context=self.context).data

    def get_applicant_detail(self, obj):
        return ProfileSerializer(obj.applicant_profile, context=self.context).data

    def get_primary_attachment(self, obj):
        first_attachment = obj.attachments.order_by("created_at", "id").first()
        if first_attachment:
            return JobApplicationAttachmentSerializer(
                first_attachment,
                context=self.context,
            ).data
        if obj.resume:
            return {
                "id": None,
                "file": obj.resume.url,
                "original_name": obj.resume.name.rsplit("/", 1)[-1],
                "content_type": "",
                "file_size": 0,
                "created_at": obj.created_at,
            }
        return None

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None

        is_owner = instance.job_post.is_owned_by(profile)
        is_admin = is_authorized_personnel(profile)
        is_applicant = bool(profile and instance.applicant_profile_id == profile.id)

        if not (is_owner or is_admin):
            data.pop("employer_notes", None)

        if not (is_owner or is_admin or is_applicant):
            data.pop("applicant_detail", None)

        return data


class JobModerationActionSerializer(serializers.Serializer):
    review_feedback = serializers.CharField(required=False, allow_blank=True)


class JobApplicationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = JobApplication
        fields = ("status", "employer_notes")


class JobSubmitSerializer(serializers.Serializer):
    pass
