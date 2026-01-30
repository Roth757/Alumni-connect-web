from rest_framework.routers import DefaultRouter

from .views import (
    DiscountOfferViewSet,
    OfferFavoriteViewSet,
    OfferRedemptionViewSet,
    PartnerViewSet,
)


router = DefaultRouter()
router.register("partners", PartnerViewSet, basename="partner")
router.register("discounts/offers", DiscountOfferViewSet, basename="discount-offer")
router.register("discounts/favorites", OfferFavoriteViewSet, basename="offer-favorite")
router.register("discounts/redemptions", OfferRedemptionViewSet, basename="offer-redemption")

urlpatterns = router.urls
