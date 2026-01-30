from rest_framework.routers import DefaultRouter

from .views import JobApplicationViewSet, JobPostViewSet


router = DefaultRouter()
router.register("jobs", JobPostViewSet, basename="job-post")
router.register("job-applications", JobApplicationViewSet, basename="job-application")

urlpatterns = router.urls
