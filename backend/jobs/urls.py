from rest_framework.routers import DefaultRouter

from .views import CompanyViewSet, JobApplicationViewSet, JobPostViewSet


router = DefaultRouter()
router.register("companies", CompanyViewSet, basename="company")
router.register("jobs", JobPostViewSet, basename="job-post")
router.register("applications", JobApplicationViewSet, basename="job-application")
router.register("job-applications", JobApplicationViewSet, basename="job-application-legacy")

urlpatterns = router.urls
