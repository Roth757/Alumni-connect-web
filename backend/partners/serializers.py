from rest_framework import serializers

from .models import DiscountOffer, OfferFavorite, OfferRedemption, Partner


class PartnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Partner
        fields = ("id", "name", "description", "website_url", "created_at", "updated_at")
        read_only_fields = ("created_at", "updated_at")


class DiscountOfferSerializer(serializers.ModelSerializer):
    partner_detail = serializers.SerializerMethodField()
    is_favorite = serializers.SerializerMethodField()
    is_redeemed = serializers.SerializerMethodField()

    class Meta:
        model = DiscountOffer
        fields = (
            "id",
            "partner",
            "partner_detail",
            "title",
            "description",
            "terms",
            "code",
            "valid_from",
            "valid_to",
            "is_active",
            "is_favorite",
            "is_redeemed",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")

    def get_partner_detail(self, obj):
        return PartnerSerializer(obj.partner, context=self.context).data

    def get_is_favorite(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.favorites.filter(profile=profile).exists()

    def get_is_redeemed(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.redemptions.filter(profile=profile).exists()


class OfferFavoriteSerializer(serializers.ModelSerializer):
    offer_detail = serializers.SerializerMethodField()

    class Meta:
        model = OfferFavorite
        fields = ("id", "offer", "offer_detail", "profile", "created_at")
        read_only_fields = ("profile", "created_at")

    def get_offer_detail(self, obj):
        return DiscountOfferSerializer(obj.offer, context=self.context).data


class OfferRedemptionSerializer(serializers.ModelSerializer):
    offer_detail = serializers.SerializerMethodField()

    class Meta:
        model = OfferRedemption
        fields = (
            "id",
            "offer",
            "offer_detail",
            "profile",
            "redeemed_at",
            "notes",
        )
        read_only_fields = ("profile", "redeemed_at")

    def get_offer_detail(self, obj):
        return DiscountOfferSerializer(obj.offer, context=self.context).data
