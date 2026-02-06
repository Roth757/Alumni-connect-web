from rest_framework.routers import DefaultRouter

from .views import (
    ConversationViewSet,
    MessageReportViewSet,
    MessageViewSet,
    ModerationAssignmentViewSet,
    ProfileBlockViewSet,
)


router = DefaultRouter()
router.register("conversations", ConversationViewSet, basename="conversation")
router.register("messages", MessageViewSet, basename="message")
router.register("profile-blocks", ProfileBlockViewSet, basename="profile-block")
router.register("message-reports", MessageReportViewSet, basename="message-report")
router.register(
    "moderation-assignments",
    ModerationAssignmentViewSet,
    basename="moderation-assignment",
)

urlpatterns = router.urls
