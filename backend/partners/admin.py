from django.contrib import admin

from .models import DiscountOffer, OfferFavorite, OfferRedemption, Partner


admin.site.register(Partner)
admin.site.register(DiscountOffer)
admin.site.register(OfferFavorite)
admin.site.register(OfferRedemption)
