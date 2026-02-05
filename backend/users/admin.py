from django.contrib import admin

from .models import Program, Profile, UserSession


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
