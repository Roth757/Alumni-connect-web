from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views
from . import viewsets

router = DefaultRouter()
router.register("profiles", viewsets.ProfileViewSet, basename="profile")
router.register("connections", viewsets.ConnectionRequestViewSet, basename="connection")
router.register("conversations", viewsets.ConversationViewSet, basename="conversation")
router.register("messages", viewsets.MessageViewSet, basename="message")
router.register("news/posts", viewsets.NewsPostViewSet, basename="news-post")
router.register("news/comments", viewsets.NewsCommentViewSet, basename="news-comment")
router.register("news/likes", viewsets.NewsLikeViewSet, basename="news-like")
router.register("events", viewsets.EventViewSet, basename="event")
router.register(
    "event-registrations",
    viewsets.EventRegistrationViewSet,
    basename="event-registration",
)
router.register("jobs", viewsets.JobPostViewSet, basename="job-post")
router.register(
    "job-applications", viewsets.JobApplicationViewSet, basename="job-application"
)
router.register("mentors", viewsets.MentorProfileViewSet, basename="mentor-profile")
router.register(
    "mentorship-requests",
    viewsets.MentorshipRequestViewSet,
    basename="mentorship-request",
)
router.register(
    "mentorship-feedback",
    viewsets.MentorshipFeedbackViewSet,
    basename="mentorship-feedback",
)
router.register("csr/initiatives", viewsets.CsrInitiativeViewSet, basename="csr-initiative")
router.register("csr/donations", viewsets.CsrDonationViewSet, basename="csr-donation")
router.register(
    "csr/volunteers",
    viewsets.CsrVolunteerSignupViewSet,
    basename="csr-volunteer",
)
router.register("partners", viewsets.PartnerViewSet, basename="partner")
router.register("discounts/offers", viewsets.DiscountOfferViewSet, basename="discount-offer")
router.register(
    "discounts/favorites",
    viewsets.OfferFavoriteViewSet,
    basename="offer-favorite",
)
router.register(
    "discounts/redemptions",
    viewsets.OfferRedemptionViewSet,
    basename="offer-redemption",
)

urlpatterns = [
    path("health/", views.health, name="health"),
    path("auth/register/", views.register, name="register"),
    path("auth/login/", views.login, name="login"),
    path("auth/logout/", views.logout, name="logout"),
    path("auth/me/", views.me, name="me"),
    path("profile/me/", views.profile_me, name="profile_me"),
    path("", include(router.urls)),
]
