from django.contrib import admin

from .models import Company, JobApplication, JobApplicationAttachment, JobPost


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "contact_email",
        "status",
        "is_partner",
        "created_by",
        "reviewed_by",
        "reviewed_at",
        "created_at",
    )
    search_fields = ("name", "contact_email")
    list_filter = ("status", "is_partner")


@admin.register(JobPost)
class JobPostAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "company_name",
        "job_type",
        "status",
        "reviewed_by",
        "reviewed_at",
        "application_deadline",
        "expires_at",
        "created_at",
    )
    search_fields = ("title", "company_name", "description", "location")
    list_filter = ("status", "job_type")


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ("job_post", "applicant_profile", "status", "created_at")
    search_fields = ("job_post__title", "applicant_profile__user__username")
    list_filter = ("status",)


@admin.register(JobApplicationAttachment)
class JobApplicationAttachmentAdmin(admin.ModelAdmin):
    list_display = (
        "application",
        "original_name",
        "content_type",
        "file_size",
        "created_at",
    )
    search_fields = ("application__job_post__title", "original_name")
