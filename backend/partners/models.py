from django.db import models

from users.models import Profile


class Partner(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    website_url = models.URLField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_partner"


class DiscountOffer(models.Model):
    partner = models.ForeignKey(
        Partner, on_delete=models.CASCADE, related_name="offers"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    terms = models.TextField(blank=True)
    code = models.CharField(max_length=60, blank=True)
    valid_from = models.DateField(blank=True, null=True)
    valid_to = models.DateField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_discountoffer"


class OfferFavorite(models.Model):
    offer = models.ForeignKey(
        DiscountOffer, on_delete=models.CASCADE, related_name="favorites"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="favorite_offers"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_offerfavorite"
        constraints = [
            models.UniqueConstraint(
                fields=["offer", "profile"],
                name="unique_offer_favorite",
            )
        ]


class OfferRedemption(models.Model):
    offer = models.ForeignKey(
        DiscountOffer, on_delete=models.CASCADE, related_name="redemptions"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="offer_redemptions"
    )
    redeemed_at = models.DateTimeField(auto_now_add=True)
    notes = models.TextField(blank=True)

    class Meta:
        db_table = "api_offerredemption"
        constraints = [
            models.UniqueConstraint(
                fields=["offer", "profile"],
                name="unique_offer_redemption",
            )
        ]
