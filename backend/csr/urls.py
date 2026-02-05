from rest_framework.routers import DefaultRouter

from .views import CsrDonationViewSet, CsrInitiativeViewSet, CsrVolunteerSignupViewSet


router = DefaultRouter()
router.register("csr/initiatives", CsrInitiativeViewSet, basename="csr-initiative")
router.register("csr/donations", CsrDonationViewSet, basename="csr-donation")
router.register("csr/volunteers", CsrVolunteerSignupViewSet, basename="csr-volunteer")

urlpatterns = router.urls
