from django.contrib import admin

from .models import MentorProfile, MentorshipFeedback, MentorshipRequest


admin.site.register(MentorProfile)
admin.site.register(MentorshipRequest)
admin.site.register(MentorshipFeedback)
