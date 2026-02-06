from django.contrib import admin

from .models import Block, Conversation, ConversationMember, Message, MessageReport


@admin.register(Block)
class BlockAdmin(admin.ModelAdmin):
    list_display = ("id", "blocker", "blocked", "created_at")
    search_fields = ("blocker__user__username", "blocked__user__username")


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ("id", "user_low", "user_high", "updated_at")
    search_fields = ("user_low__user__username", "user_high__user__username")


@admin.register(ConversationMember)
class ConversationMemberAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "user", "last_read_message", "last_read_at")
    search_fields = ("user__user__username",)


@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ("id", "conversation", "sender", "status", "created_at", "deleted_at")
    search_fields = ("sender__user__username", "body")


@admin.register(MessageReport)
class MessageReportAdmin(admin.ModelAdmin):
    list_display = ("id", "message", "reporter", "reason", "status", "created_at")
    search_fields = ("reporter__user__username", "reason")

