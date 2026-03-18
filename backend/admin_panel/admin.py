from django.contrib import admin

from .models import AdminAuditLog, SystemSetting


@admin.register(SystemSetting)
class SystemSettingAdmin(admin.ModelAdmin):
    list_display = ("key", "category", "value_type", "is_editable", "updated_at")
    search_fields = ("key", "category", "description")
    list_filter = ("category", "value_type", "is_editable")


@admin.register(AdminAuditLog)
class AdminAuditLogAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "created_at",
        "actor",
        "module",
        "action",
        "target_type",
        "target_id",
        "result",
    )
    search_fields = ("module", "action", "target_type", "target_id", "message")
    list_filter = ("module", "action", "result")
    readonly_fields = (
        "created_at",
        "actor",
        "module",
        "action",
        "target_type",
        "target_id",
        "result",
        "message",
        "metadata",
        "ip_address",
        "user_agent",
    )
