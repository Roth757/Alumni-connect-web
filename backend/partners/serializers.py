from decimal import Decimal, InvalidOperation

from rest_framework import serializers

from jobs.models import Company
from .availability import benefits_today
from .models import DiscountOffer, OfferFavorite, OfferRedemption, Partner


class PartnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Partner
        fields = (
            "id",
            "name",
            "description",
            "website_url",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at")


class DiscountOfferSerializer(serializers.ModelSerializer):
    partner = serializers.PrimaryKeyRelatedField(
        queryset=Partner.objects.all(),
        required=False,
    )
    company = serializers.PrimaryKeyRelatedField(
        queryset=Company.objects.filter(
            status=Company.Status.APPROVED,
            is_partner=True,
        ),
        required=False,
        allow_null=True,
        write_only=True,
    )
    partner_detail = serializers.SerializerMethodField()
    is_favorite = serializers.SerializerMethodField()
    is_redeemed = serializers.SerializerMethodField()
    discount_label = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()

    class Meta:
        model = DiscountOffer
        fields = (
            "id",
            "partner",
            "company",
            "partner_detail",
            "title",
            "description",
            "terms",
            "code",
            "discount_type",
            "discount_percentage",
            "discount_value",
            "discount_currency",
            "discount_label",
            "valid_from",
            "valid_to",
            "is_active",
            "is_available",
            "is_favorite",
            "is_redeemed",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_at", "updated_at", "discount_label", "is_available")

    def _resolve_partner_company(self, company: Company) -> Partner:
        partner = Partner.objects.filter(name__iexact=company.name).order_by(
            "-created_at"
        ).first()
        if not partner:
            partner = Partner()

        partner.sync_from_company(company)
        partner.save()
        return partner

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        company = attrs.pop("company", None)
        partner = attrs.get("partner", getattr(instance, "partner", None))

        if company is not None:
            partner = self._resolve_partner_company(company)
            attrs["partner"] = partner
        elif partner is None:
            raise serializers.ValidationError(
                {"company": "An approved partner company is required."}
            )

        discount_type = attrs.get(
            "discount_type", getattr(instance, "discount_type", DiscountOffer.DiscountType.OFFER)
        )
        discount_percentage = attrs.get(
            "discount_percentage", getattr(instance, "discount_percentage", None)
        )
        discount_value = attrs.get("discount_value", getattr(instance, "discount_value", None))

        valid_from = attrs.get("valid_from", getattr(instance, "valid_from", None))
        valid_to = attrs.get("valid_to", getattr(instance, "valid_to", None))
        if valid_from and valid_to and valid_to < valid_from:
            raise serializers.ValidationError({"valid_to": "Expiration date must be after start date."})

        currency = str(
            attrs.get("discount_currency", getattr(instance, "discount_currency", "USD")) or "USD"
        ).upper()
        if len(currency) != 3 or not currency.isalpha():
            raise serializers.ValidationError(
                {"discount_currency": "Use a valid 3-letter currency code."}
            )
        attrs["discount_currency"] = currency

        if discount_percentage is not None:
            try:
                percentage = Decimal(str(discount_percentage))
            except (InvalidOperation, TypeError, ValueError):
                raise serializers.ValidationError(
                    {"discount_percentage": "Enter a valid percentage value."}
                )
            if percentage <= 0 or percentage > 100:
                raise serializers.ValidationError(
                    {"discount_percentage": "Percentage must be greater than 0 and up to 100."}
                )
            attrs["discount_percentage"] = percentage

        if discount_value is not None:
            try:
                amount = Decimal(str(discount_value))
            except (InvalidOperation, TypeError, ValueError):
                raise serializers.ValidationError({"discount_value": "Enter a valid discount value."})
            if amount <= 0:
                raise serializers.ValidationError(
                    {"discount_value": "Discount value must be greater than 0."}
                )
            attrs["discount_value"] = amount

        if discount_type == DiscountOffer.DiscountType.PERCENTAGE:
            if discount_percentage in {None, ""}:
                raise serializers.ValidationError(
                    {"discount_percentage": "Percentage is required for percentage discounts."}
                )
            attrs["discount_value"] = None
        elif discount_type == DiscountOffer.DiscountType.FIXED_VALUE:
            if discount_value in {None, ""}:
                raise serializers.ValidationError(
                    {"discount_value": "Discount value is required for fixed-value discounts."}
                )
            attrs["discount_percentage"] = None

        return attrs

    def get_partner_detail(self, obj):
        return PartnerSerializer(obj.partner, context=self.context).data

    def get_discount_label(self, obj):
        if obj.discount_type == DiscountOffer.DiscountType.PERCENTAGE and obj.discount_percentage:
            return f"{obj.discount_percentage}% off"
        if obj.discount_type == DiscountOffer.DiscountType.FIXED_VALUE and obj.discount_value:
            return f"{(obj.discount_currency or 'USD').upper()} {obj.discount_value} off"
        return "Special offer"

    def get_is_available(self, obj):
        today = benefits_today()
        if not obj.is_active or not obj.partner.is_active:
            return False
        if obj.valid_from and obj.valid_from > today:
            return False
        if obj.valid_to and obj.valid_to < today:
            return False
        return True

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
