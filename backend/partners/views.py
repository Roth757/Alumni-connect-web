from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated

from api.permissions import IsAdminOrModerator, IsApprovedProfile
from api.viewsets_base import ApprovedModelViewSet, is_admin_or_moderator

from .models import DiscountOffer, OfferFavorite, OfferRedemption, Partner
from .serializers import (
    DiscountOfferSerializer,
    OfferFavoriteSerializer,
    OfferRedemptionSerializer,
    PartnerSerializer,
)


class PartnerViewSet(ApprovedModelViewSet):
    serializer_class = PartnerSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = Partner.objects.all()
        if not is_admin_or_moderator(profile):
            queryset = queryset.filter(is_active=True)
        return queryset.order_by("name")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()


class DiscountOfferViewSet(ApprovedModelViewSet):
    serializer_class = DiscountOfferSerializer
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        queryset = DiscountOffer.objects.select_related("partner").prefetch_related(
            "favorites", "redemptions"
        )
        if not is_admin_or_moderator(profile):
            today = timezone.localdate()
            queryset = queryset.filter(
                is_active=True,
                partner__is_active=True,
            ).filter(
                Q(valid_from__isnull=True) | Q(valid_from__lte=today),
                Q(valid_to__isnull=True) | Q(valid_to__gte=today),
            )
        return queryset.order_by("-created_at")

    def get_permissions(self):
        if self.action in {"create", "update", "partial_update", "destroy"}:
            return [IsAuthenticated(), IsApprovedProfile(), IsAdminOrModerator()]
        return super().get_permissions()


class OfferFavoriteViewSet(ApprovedModelViewSet):
    serializer_class = OfferFavoriteSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return OfferFavorite.objects.none()
        return OfferFavorite.objects.select_related("offer__partner").filter(
            profile=profile
        ).order_by("-created_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        serializer.save(profile=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.profile != profile:
            raise PermissionDenied("Cannot delete this favorite.")
        instance.delete()


class OfferRedemptionViewSet(ApprovedModelViewSet):
    serializer_class = OfferRedemptionSerializer
    http_method_names = ["get", "post", "delete"]

    def get_queryset(self):
        profile = self.get_profile()
        if not profile:
            return OfferRedemption.objects.none()
        return OfferRedemption.objects.select_related("offer__partner").filter(
            profile=profile
        ).order_by("-redeemed_at")

    def perform_create(self, serializer):
        profile = self.get_profile()
        offer = serializer.validated_data.get("offer")
        today = timezone.localdate()

        if not offer or not offer.is_active or not offer.partner.is_active:
            raise ValidationError({"error": "This discount offer is not available."})
        if offer.valid_from and offer.valid_from > today:
            raise ValidationError({"error": "This discount offer is not available yet."})
        if offer.valid_to and offer.valid_to < today:
            raise ValidationError({"error": "This discount offer has expired."})

        serializer.save(profile=profile)

    def perform_destroy(self, instance):
        profile = self.get_profile()
        if instance.profile != profile:
            raise PermissionDenied("Cannot delete this redemption.")
        instance.delete()
