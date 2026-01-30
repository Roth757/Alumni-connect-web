from django.contrib import admin

from .models import Event, EventRegistration, Notification


admin.site.register(Event)
admin.site.register(EventRegistration)
admin.site.register(Notification)
