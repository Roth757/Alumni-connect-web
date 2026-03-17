from decimal import Decimal

from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import CsrInitiative, CsrParticipation


class CsrInitiativeSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = CsrInitiative
        fields = (
            "id",
            "title",
            "category",
            "status",
            "start_date",
            "end_date",
        )
        read_only_fields = fields


class CsrInitiativeSerializer(serializers.ModelSerializer):
    created_by_detail = serializers.SerializerMethodField()
    participant_count = serializers.SerializerMethodField()
    spots_remaining = serializers.SerializerMethodField()
    user_has_contributed = serializers.SerializerMethodField()
    user_is_volunteering = serializers.SerializerMethodField()
    can_participate = serializers.SerializerMethodField()

    class Meta:
        model = CsrInitiative
        fields = (
            "id",
            "created_by",
            "created_by_detail",
            "title",
            "description",
            "objective",
            "category",
            "funding_goal",
            "amount_raised",
            "start_date",
            "end_date",
            "status",
            "cover_image",
            "location",
            "max_participants",
            "participant_count",
            "spots_remaining",
            "user_has_contributed",
            "user_is_volunteering",
            "can_participate",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "created_by",
            "amount_raised",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        start_date = attrs.get("start_date", getattr(instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(instance, "end_date", None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                {"end_date": "End date must be on or after the start date."}
            )

        category = attrs.get("category", getattr(instance, "category", None))
        funding_goal = attrs.get("funding_goal", getattr(instance, "funding_goal", None))
        if category in {
            CsrInitiative.Category.DONATION,
            CsrInitiative.Category.FUNDRAISING,
        }:
            if funding_goal is None:
                raise serializers.ValidationError(
                    {
                        "funding_goal": "Funding goal is required for donation and fundraising initiatives."
                    }
                )
            if Decimal(str(funding_goal)) <= 0:
                raise serializers.ValidationError(
                    {"funding_goal": "Funding goal must be greater than zero."}
                )

        max_participants = attrs.get(
            "max_participants",
            getattr(instance, "max_participants", None),
        )
        if max_participants is not None and int(max_participants) <= 0:
            raise serializers.ValidationError(
                {"max_participants": "Max participants must be greater than zero."}
            )
        return attrs

    def get_created_by_detail(self, obj):
        return ProfileSerializer(obj.created_by, context=self.context).data

    def get_participant_count(self, obj):
        return obj.participations.filter(
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER
        ).exclude(
            volunteer_status=CsrParticipation.VolunteerStatus.WITHDRAWN
        ).count()

    def get_spots_remaining(self, obj):
        if obj.max_participants is None:
            return None
        remaining = obj.max_participants - self.get_participant_count(obj)
        return max(remaining, 0)

    def _request_profile(self):
        request = self.context.get("request")
        return getattr(request.user, "profile", None) if request else None

    def get_user_has_contributed(self, obj):
        profile = self._request_profile()
        if not profile:
            return False
        return obj.participations.filter(
            user=profile,
            participation_type__in={
                CsrParticipation.ParticipationType.DONATION,
                CsrParticipation.ParticipationType.FUNDRAISING,
            },
            payment_status=CsrParticipation.PaymentStatus.SUCCESS,
        ).exists()

    def get_user_is_volunteering(self, obj):
        profile = self._request_profile()
        if not profile:
            return False
        return obj.participations.filter(
            user=profile,
            participation_type=CsrParticipation.ParticipationType.VOLUNTEER,
        ).exclude(
            volunteer_status=CsrParticipation.VolunteerStatus.WITHDRAWN
        ).exists()

    def get_can_participate(self, obj):
        return obj.is_open_for_participation()


class CsrParticipationSerializer(serializers.ModelSerializer):
    initiative_detail = serializers.SerializerMethodField()
    user_detail = serializers.SerializerMethodField()

    class Meta:
        model = CsrParticipation
        fields = (
            "id",
            "initiative",
            "initiative_detail",
            "user",
            "user_detail",
            "participation_type",
            "amount",
            "payment_status",
            "volunteer_status",
            "attendance_status",
            "payment_provider",
            "payment_session_id",
            "transaction_reference",
            "notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "user",
            "payment_provider",
            "payment_session_id",
            "transaction_reference",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        initiative = attrs.get("initiative", getattr(instance, "initiative", None))
        participation_type = attrs.get(
            "participation_type",
            getattr(instance, "participation_type", None),
        )
        amount = attrs.get("amount", getattr(instance, "amount", None))

        if initiative and participation_type and initiative.category != participation_type:
            raise serializers.ValidationError(
                {
                    "participation_type": "Participation type must match the initiative category."
                }
            )

        if participation_type in {
            CsrParticipation.ParticipationType.DONATION,
            CsrParticipation.ParticipationType.FUNDRAISING,
        }:
            if amount is None:
                raise serializers.ValidationError(
                    {"amount": "Amount is required for donation/fundraising."}
                )
            if Decimal(str(amount)) <= 0:
                raise serializers.ValidationError(
                    {"amount": "Amount must be greater than zero."}
                )

        if (
            participation_type == CsrParticipation.ParticipationType.VOLUNTEER
            and amount is not None
        ):
            raise serializers.ValidationError(
                {"amount": "Volunteer participation should not include an amount."}
            )

        return attrs

    def get_initiative_detail(self, obj):
        return CsrInitiativeSummarySerializer(obj.initiative, context=self.context).data

    def get_user_detail(self, obj):
        return ProfileSerializer(obj.user, context=self.context).data


class CsrPaymentSessionRequestSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    notes = serializers.CharField(required=False, allow_blank=True)


class CsrPaymentVerificationSerializer(serializers.Serializer):
    session_id = serializers.CharField()
    verification_token = serializers.CharField()
    status = serializers.CharField(required=False, allow_blank=True)
    transaction_reference = serializers.CharField(required=False, allow_blank=True)
