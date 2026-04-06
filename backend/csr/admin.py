from django.contrib import admin

from .models import CsrDonation, CsrInitiative, CsrParticipation, CsrVolunteerSignup


admin.site.register(CsrInitiative)
admin.site.register(CsrParticipation)
admin.site.register(CsrDonation)
admin.site.register(CsrVolunteerSignup)
