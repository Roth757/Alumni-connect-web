from rest_framework.routers import DefaultRouter

from .views import MentorProfileViewSet, MentorshipFeedbackViewSet, MentorshipRequestViewSet


router = DefaultRouter()
router.register("mentors", MentorProfileViewSet, basename="mentor-profile")
router.register("mentorship-requests", MentorshipRequestViewSet, basename="mentorship-request")
router.register("mentorship-feedback", MentorshipFeedbackViewSet, basename="mentorship-feedback")

urlpatterns = router.urls
