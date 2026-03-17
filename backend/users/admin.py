from django.contrib import admin

from .models import Program, Profile, UserActivityLog, UserSession, UserSettings


@admin.register(Program)
class ProgramAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active", "created_at")
    search_fields = ("name",)
    list_filter = ("is_active",)


@admin.register(UserSession)
class UserSessionAdmin(admin.ModelAdmin):
    list_display = ("user", "session_key", "started_at", "last_seen_at", "ended_at")
    search_fields = ("user__username", "session_key", "ip_address")
    list_filter = ("started_at", "ended_at")


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "approval_status", "program", "graduation_year")
    list_filter = ("role", "approval_status")
    search_fields = ("user__username", "user__email", "program")


@admin.register(UserSettings)
class UserSettingsAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "email_notifications_enabled",
        "push_notifications_enabled",
        "allow_connection_requests",
        "updated_at",
    )
    search_fields = ("user__username", "user__email")
    list_filter = (
        "email_notifications_enabled",
        "push_notifications_enabled",
        "event_notifications_enabled",
        "mentorship_notifications_enabled",
        "job_notifications_enabled",
        "csr_notifications_enabled",
        "allow_connection_requests",
        "profile_visibility",
        "network_visibility",
        "activity_visibility",
    )


@admin.register(UserActivityLog)
class UserActivityLogAdmin(admin.ModelAdmin):
    list_display = ("user", "activity_type", "description", "created_at")
    search_fields = ("user__username", "description", "activity_type")
    list_filter = ("activity_type", "created_at")
