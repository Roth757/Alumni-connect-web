from django.contrib import admin

from .models import CsrDonation, CsrInitiative, CsrVolunteerSignup


admin.site.register(CsrInitiative)
admin.site.register(CsrDonation)
admin.site.register(CsrVolunteerSignup)
