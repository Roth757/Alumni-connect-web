from django.contrib import admin

from .models import Connection, ConnectionRequest


@admin.register(ConnectionRequest)
class ConnectionRequestAdmin(admin.ModelAdmin):
    list_display = ("id", "from_profile", "to_profile", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = (
        "from_profile__user__username",
        "to_profile__user__username",
        "from_profile__user__first_name",
        "to_profile__user__first_name",
    )


@admin.register(Connection)
class ConnectionAdmin(admin.ModelAdmin):
    list_display = ("id", "profile_a", "profile_b", "is_active", "connected_at")
    list_filter = ("is_active", "connected_at")
    search_fields = (
        "profile_a__user__username",
        "profile_b__user__username",
        "profile_a__user__first_name",
        "profile_b__user__first_name",
    )
