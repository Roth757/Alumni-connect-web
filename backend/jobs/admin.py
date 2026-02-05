from django.contrib import admin

from .models import JobApplication, JobPost


admin.site.register(JobPost)
admin.site.register(JobApplication)
