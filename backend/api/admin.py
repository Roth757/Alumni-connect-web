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
    Notification,
    OfferFavorite,
    OfferRedemption,
    Partner,
    Post,
    PostComment,
    PostLike,
    PostMedia,
)


admin.site.register(ConnectionRequest)
admin.site.register(Conversation)
admin.site.register(Message)
admin.site.register(NewsPost)
admin.site.register(NewsComment)
admin.site.register(NewsLike)
admin.site.register(Post)
admin.site.register(PostMedia)
admin.site.register(PostLike)
admin.site.register(PostComment)
admin.site.register(Event)
admin.site.register(EventRegistration)
admin.site.register(Notification)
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
