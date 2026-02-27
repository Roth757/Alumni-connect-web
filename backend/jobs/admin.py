from django.contrib import admin

from .models import Company, JobApplication, JobPost


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ("name", "contact_email", "is_partner", "created_by", "created_at")
    search_fields = ("name", "contact_email")
    list_filter = ("is_partner",)


@admin.register(JobPost)
class JobPostAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "company_name",
        "job_type",
        "status",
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
