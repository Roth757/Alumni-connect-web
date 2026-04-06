from decimal import Decimal, InvalidOperation

from rest_framework import serializers

from api.sanitizers import (
    extract_plain_text_from_rich_text,
    json_size,
    sanitize_rich_text,
)
from users.serializers import ProfileSerializer

from .models import Event, EventCheckIn, EventRegistration, Notification


MAX_RICH_TEXT_SIZE = 200_000


class EventSerializer(serializers.ModelSerializer):
    created_by_detail = serializers.SerializerMethodField()
    registration_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()
    spots_remaining = serializers.SerializerMethodField()
    posting_style = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = (
            "id",
            "created_by",
            "created_by_detail",
            "title",
            "description",
            "description_rich",
            "location",
            "start_at",
            "end_at",
            "category",
            "capacity",
            "registration_fee",
            "registration_currency",
            "status",
            "posting_style",
            "registration_count",
            "is_registered",
            "spots_remaining",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_by", "posting_style", "created_at", "updated_at")

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        start_at = attrs.get("start_at", getattr(instance, "start_at", None))
        end_at = attrs.get("end_at", getattr(instance, "end_at", None))

        if start_at and end_at and end_at < start_at:
            raise serializers.ValidationError(
                {"end_at": "End time must be after the start time."}
            )

        if "description_rich" in attrs:
            rich_payload = sanitize_rich_text(attrs.get("description_rich"))
            if rich_payload:
                rich_size = json_size(rich_payload)
                if rich_size is None or rich_size > MAX_RICH_TEXT_SIZE:
                    raise serializers.ValidationError(
                        {"description_rich": "Description content is too large."}
                    )
            attrs["description_rich"] = rich_payload
            rich_plain = extract_plain_text_from_rich_text(rich_payload)
            if rich_plain:
                attrs["description"] = rich_plain

        registration_fee = attrs.get(
            "registration_fee",
            getattr(instance, "registration_fee", Decimal("0")),
        )
        try:
            registration_fee = Decimal(str(registration_fee))
        except (InvalidOperation, TypeError, ValueError):
            raise serializers.ValidationError(
                {"registration_fee": "Enter a valid registration fee amount."}
            )
        if registration_fee < 0:
            raise serializers.ValidationError(
                {"registration_fee": "Registration fee cannot be negative."}
            )
        attrs["registration_fee"] = registration_fee

        registration_currency = str(
            attrs.get(
                "registration_currency",
                getattr(instance, "registration_currency", "USD"),
            )
            or "USD"
        ).upper()
        if len(registration_currency) != 3 or not registration_currency.isalpha():
            raise serializers.ValidationError(
                {"registration_currency": "Use a valid 3-letter currency code."}
            )
        attrs["registration_currency"] = registration_currency

        return attrs

    def get_created_by_detail(self, obj):
        return ProfileSerializer(obj.created_by, context=self.context).data

    def get_posting_style(self, _obj):
        return "event"

    def get_registration_count(self, obj):
        return obj.registrations.exclude(
            status=EventRegistration.Status.CANCELED
        ).count()

    def get_is_registered(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.registrations.exclude(
            status=EventRegistration.Status.CANCELED
        ).filter(profile=profile).exists()

    def get_spots_remaining(self, obj):
        if obj.capacity is None:
            return None
        registered = obj.registrations.exclude(
            status=EventRegistration.Status.CANCELED
        ).count()
        return max(obj.capacity - registered, 0)


class EventRegistrationSerializer(serializers.ModelSerializer):
    event_detail = serializers.SerializerMethodField()

    class Meta:
        model = EventRegistration
        fields = (
            "id",
            "event",
            "event_detail",
            "profile",
            "status",
            "confirmation_code",
            "qr_token",
            "checked_in_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "profile",
            "confirmation_code",
            "qr_token",
            "checked_in_at",
            "created_at",
            "updated_at",
        )

    def get_event_detail(self, obj):
        return EventSerializer(obj.event, context=self.context).data


class EventCheckInSerializer(serializers.ModelSerializer):
    registration_detail = serializers.SerializerMethodField()
    checked_in_profile_detail = serializers.SerializerMethodField()

    class Meta:
        model = EventCheckIn
        fields = (
            "id",
            "event",
            "registration",
            "registration_detail",
            "checked_in_profile",
            "checked_in_profile_detail",
            "method",
            "notes",
            "created_at",
        )
        read_only_fields = ("created_at",)

    def get_registration_detail(self, obj):
        return EventRegistrationSerializer(obj.registration, context=self.context).data

    def get_checked_in_profile_detail(self, obj):
        if not obj.checked_in_profile:
            return None
        return ProfileSerializer(obj.checked_in_profile, context=self.context).data


class NotificationSerializer(serializers.ModelSerializer):
    event_detail = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = (
            "id",
            "type",
            "title",
            "body",
            "event",
            "event_detail",
            "created_at",
            "read_at",
        )
        read_only_fields = (
            "type",
            "title",
            "body",
            "event",
            "event_detail",
            "created_at",
        )

    def get_event_detail(self, obj):
        if not obj.event:
            return None
        return EventSerializer(obj.event, context=self.context).data
