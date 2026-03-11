from django.contrib import admin

from .models import Event, EventRegistration, Notification


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "category",
        "status",
        "start_at",
        "registration_fee",
        "registration_currency",
        "created_by",
    )
    search_fields = ("title", "description", "location")
    list_filter = ("status", "category", "registration_currency")


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ("event", "profile", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("event__title", "profile__user__username")


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("profile", "type", "title", "created_at", "read_at")
    search_fields = ("title", "body", "profile__user__username")
    list_filter = ("type",)
