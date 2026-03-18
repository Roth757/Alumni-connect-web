from django.conf import settings
from django.db import models


class SystemSetting(models.Model):
    class ValueType(models.TextChoices):
        INTEGER = "integer", "Integer"
        BOOLEAN = "boolean", "Boolean"
        STRING = "string", "String"
        JSON = "json", "JSON"

    key = models.CharField(max_length=120, unique=True)
    category = models.CharField(max_length=40, default="general")
    value = models.JSONField(blank=True, null=True)
    default_value = models.JSONField(blank=True, null=True)
    value_type = models.CharField(
        max_length=20,
        choices=ValueType.choices,
        default=ValueType.STRING,
    )
    description = models.CharField(max_length=255, blank=True)
    is_editable = models.BooleanField(default=True)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="admin_settings_updated",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_systemsetting"
        indexes = [
            models.Index(fields=["category", "key"]),
            models.Index(fields=["updated_at"]),
        ]

    def __str__(self):
        return self.key


class AdminAuditLog(models.Model):
    class Result(models.TextChoices):
        SUCCESS = "success", "Success"
        DENIED = "denied", "Denied"
        FAILED = "failed", "Failed"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        blank=True,
        null=True,
        related_name="admin_audit_logs",
    )
    module = models.CharField(max_length=60)
    action = models.CharField(max_length=80)
    target_type = models.CharField(max_length=60, blank=True)
    target_id = models.CharField(max_length=80, blank=True)
    result = models.CharField(
        max_length=20,
        choices=Result.choices,
        default=Result.SUCCESS,
    )
    message = models.CharField(max_length=255, blank=True)
    metadata = models.JSONField(blank=True, null=True)
    ip_address = models.GenericIPAddressField(blank=True, null=True)
    user_agent = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_adminauditlog"
        indexes = [
            models.Index(fields=["module", "created_at"]),
            models.Index(fields=["action", "created_at"]),
            models.Index(fields=["result", "created_at"]),
            models.Index(fields=["actor", "created_at"]),
        ]

    def __str__(self):
        return f"{self.module}:{self.action}:{self.created_at.isoformat()}"
