from rest_framework.routers import DefaultRouter

from .views import EventRegistrationViewSet, EventViewSet, NotificationViewSet


router = DefaultRouter()
router.register("events", EventViewSet, basename="event")
router.register("event-registrations", EventRegistrationViewSet, basename="event-registration")
router.register("notifications", NotificationViewSet, basename="notification")

urlpatterns = router.urls
