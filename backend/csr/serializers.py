from django.db.models import Sum
from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import CsrDonation, CsrInitiative, CsrVolunteerSignup


class CsrInitiativeSerializer(serializers.ModelSerializer):
    created_by_detail = serializers.SerializerMethodField()
    donation_total = serializers.SerializerMethodField()
    volunteer_count = serializers.SerializerMethodField()
    has_donated = serializers.SerializerMethodField()
    is_volunteering = serializers.SerializerMethodField()

    class Meta:
        model = CsrInitiative
        fields = (
            "id",
            "created_by",
            "created_by_detail",
            "title",
            "description",
            "goal_amount",
            "starts_on",
            "ends_on",
            "status",
            "donation_total",
            "volunteer_count",
            "has_donated",
            "is_volunteering",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_by", "created_at", "updated_at")

    def get_created_by_detail(self, obj):
        return ProfileSerializer(obj.created_by, context=self.context).data

    def get_donation_total(self, obj):
        total = obj.donations.filter(status=CsrDonation.Status.PAID).aggregate(
            total=Sum("amount")
        )["total"]
        return total or 0

    def get_volunteer_count(self, obj):
        return obj.volunteer_signups.exclude(
            status=CsrVolunteerSignup.Status.CANCELED
        ).count()

    def get_has_donated(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.donations.filter(donor=profile).exists()

    def get_is_volunteering(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.volunteer_signups.exclude(
            status=CsrVolunteerSignup.Status.CANCELED
        ).filter(volunteer=profile).exists()


class CsrDonationSerializer(serializers.ModelSerializer):
    initiative_detail = serializers.SerializerMethodField()

    class Meta:
        model = CsrDonation
        fields = (
            "id",
            "initiative",
            "initiative_detail",
            "donor",
            "amount",
            "status",
            "created_at",
        )
        read_only_fields = ("donor", "created_at")

    def get_initiative_detail(self, obj):
        return CsrInitiativeSerializer(obj.initiative, context=self.context).data


class CsrVolunteerSignupSerializer(serializers.ModelSerializer):
    initiative_detail = serializers.SerializerMethodField()

    class Meta:
        model = CsrVolunteerSignup
        fields = (
            "id",
            "initiative",
            "initiative_detail",
            "volunteer",
            "status",
            "created_at",
        )
        read_only_fields = ("volunteer", "created_at")

    def get_initiative_detail(self, obj):
        return CsrInitiativeSerializer(obj.initiative, context=self.context).data
