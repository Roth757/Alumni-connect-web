from django.contrib import admin

from .models import (
    ConnectionRequest,
    Conversation,
    CsrDonation,
    CsrInitiative,
    CsrVolunteerSignup,
    DiscountOffer,
    Event,
    EventRegistration,
    JobApplication,
    JobPost,
    MentorProfile,
    MentorshipFeedback,
    MentorshipRequest,
    Message,
    NewsComment,
    NewsLike,
    NewsPost,
    OfferFavorite,
    OfferRedemption,
    Partner,
    Profile,
)


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "approval_status", "program", "graduation_year")
    list_filter = ("role", "approval_status")
    search_fields = ("user__username", "user__email", "program")


admin.site.register(ConnectionRequest)
admin.site.register(Conversation)
admin.site.register(Message)
admin.site.register(NewsPost)
admin.site.register(NewsComment)
admin.site.register(NewsLike)
admin.site.register(Event)
admin.site.register(EventRegistration)
admin.site.register(JobPost)
admin.site.register(JobApplication)
admin.site.register(MentorProfile)
admin.site.register(MentorshipRequest)
admin.site.register(MentorshipFeedback)
admin.site.register(CsrInitiative)
admin.site.register(CsrDonation)
admin.site.register(CsrVolunteerSignup)
admin.site.register(Partner)
admin.site.register(DiscountOffer)
admin.site.register(OfferFavorite)
admin.site.register(OfferRedemption)
