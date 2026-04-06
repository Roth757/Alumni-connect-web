from rest_framework.routers import DefaultRouter

from django.urls import path

from .views import (
    CsrInitiativeViewSet,
    CsrParticipationViewSet,
    csr_payment_webhook,
    verify_csr_payment,
)


router = DefaultRouter()
router.register("csr/initiatives", CsrInitiativeViewSet, basename="csr-initiative")
router.register("csr/participations", CsrParticipationViewSet, basename="csr-participation")

urlpatterns = router.urls + [
    path("csr/payments/verify/", verify_csr_payment, name="csr-payment-verify"),
    path("csr/payments/webhook/", csr_payment_webhook, name="csr-payment-webhook"),
]
