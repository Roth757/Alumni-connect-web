from django.contrib import admin

from .models import (
    Conversation,
    Message,
    MessageReport,
    ModerationAssignment,
    ProfileBlock,
)


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "type", "connection", "created_by", "created_at")
    list_filter = ("type", "created_at")


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "conversation",
        "sender",
        "recipient",
        "is_flagged",
        "moderation_status",
        "created_at",
    )
    list_filter = ("is_flagged", "moderation_status", "created_at")
    search_fields = ("body", "flag_reason", "sender__user__username")


@admin.register(ProfileBlock)
class ProfileBlockAdmin(admin.ModelAdmin):
    list_display = ("id", "blocker", "blocked", "is_active", "created_at")
    list_filter = ("is_active", "created_at")


@admin.register(ModerationAssignment)
class ModerationAssignmentAdmin(admin.ModelAdmin):
    list_display = ("id", "moderator", "assigned_by", "is_active", "assigned_at")
    list_filter = ("is_active", "assigned_at")


@admin.register(MessageReport)
class MessageReportAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "message",
        "reporter",
        "reported_profile",
        "status",
        "assigned_moderator",
        "created_at",
    )
    list_filter = ("status", "reason_code", "created_at")
    search_fields = ("details", "resolution_notes")
