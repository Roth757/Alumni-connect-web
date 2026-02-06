from connections.views import ConnectionRequestViewSet
from csr.views import CsrDonationViewSet, CsrInitiativeViewSet, CsrVolunteerSignupViewSet
from events.views import EventRegistrationViewSet, EventViewSet, NotificationViewSet
from jobs.views import JobApplicationViewSet, JobPostViewSet
from mentorship.views import (
    MentorProfileViewSet,
    MentorshipFeedbackViewSet,
    MentorshipRequestViewSet,
)
from messaging.views import (
    ConversationViewSet,
    MessageReportViewSet,
    MessageViewSet,
    ModerationAssignmentViewSet,
    ProfileBlockViewSet,
)
from news.views import NewsCommentViewSet, NewsLikeViewSet, NewsPostViewSet
from partners.views import (
    DiscountOfferViewSet,
    OfferFavoriteViewSet,
    OfferRedemptionViewSet,
    PartnerViewSet,
)
from users.viewsets import ProfileViewSet

__all__ = [
    "ProfileViewSet",
    "ConnectionRequestViewSet",
    "ConversationViewSet",
    "MessageViewSet",
    "ProfileBlockViewSet",
    "MessageReportViewSet",
    "ModerationAssignmentViewSet",
    "NewsPostViewSet",
    "NewsCommentViewSet",
    "NewsLikeViewSet",
    "EventViewSet",
    "EventRegistrationViewSet",
    "JobPostViewSet",
    "JobApplicationViewSet",
    "MentorProfileViewSet",
    "MentorshipRequestViewSet",
    "MentorshipFeedbackViewSet",
    "CsrInitiativeViewSet",
    "CsrDonationViewSet",
    "CsrVolunteerSignupViewSet",
    "PartnerViewSet",
    "DiscountOfferViewSet",
    "OfferFavoriteViewSet",
    "OfferRedemptionViewSet",
    "NotificationViewSet",
]
