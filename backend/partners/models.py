from __future__ import annotations

from typing import TYPE_CHECKING

from django.db import models

from users.models import Profile

if TYPE_CHECKING:
    from jobs.models import Company


class Partner(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    website_url = models.URLField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_partner"

    def sync_from_company(self, company: Company):
        self.name = company.name
        self.website_url = company.website or ""
        self.is_active = (
            company.status == company.Status.APPROVED and company.is_partner
        )


class DiscountOffer(models.Model):
    class DiscountType(models.TextChoices):
        PERCENTAGE = "percentage", "Percentage"
        FIXED_VALUE = "fixed_value", "Fixed value"
        OFFER = "offer", "Special offer"

    partner = models.ForeignKey(
        Partner, on_delete=models.CASCADE, related_name="offers"
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    terms = models.TextField(blank=True)
    code = models.CharField(max_length=60, blank=True)
    discount_type = models.CharField(
        max_length=20, choices=DiscountType.choices, default=DiscountType.OFFER
    )
    discount_percentage = models.DecimalField(
        max_digits=5, decimal_places=2, blank=True, null=True
    )
    discount_value = models.DecimalField(
        max_digits=10, decimal_places=2, blank=True, null=True
    )
    discount_currency = models.CharField(max_length=3, default="USD")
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
