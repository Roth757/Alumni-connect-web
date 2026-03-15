from django.contrib import admin

from .models import MentorProfile, MentorshipFeedback, MentorshipRequest


@admin.register(MentorProfile)
class MentorProfileAdmin(admin.ModelAdmin):
    list_display = ("id", "profile", "is_active", "updated_at")
    search_fields = (
        "profile__user__username",
        "profile__user__first_name",
        "profile__user__last_name",
        "expertise",
    )
    list_filter = ("is_active",)


@admin.register(MentorshipRequest)
class MentorshipRequestAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "mentor",
        "mentee",
        "status",
        "scheduled_at",
        "approved_at",
        "completed_at",
    )
    search_fields = (
        "mentor__profile__user__username",
        "mentor__profile__user__first_name",
        "mentor__profile__user__last_name",
        "mentee__user__username",
        "mentee__user__first_name",
        "mentee__user__last_name",
        "message",
    )
    list_filter = ("status",)


@admin.register(MentorshipFeedback)
class MentorshipFeedbackAdmin(admin.ModelAdmin):
    list_display = ("id", "mentorship", "author", "rating", "created_at")
    search_fields = (
        "author__user__username",
        "mentorship__mentor__profile__user__username",
        "mentorship__mentee__user__username",
    )
    list_filter = ("rating",)
