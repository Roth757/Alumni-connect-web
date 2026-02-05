from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import Event, EventRegistration, Notification


class EventSerializer(serializers.ModelSerializer):
    created_by_detail = serializers.SerializerMethodField()
    registration_count = serializers.SerializerMethodField()
    is_registered = serializers.SerializerMethodField()
    spots_remaining = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = (
            "id",
            "created_by",
            "created_by_detail",
            "title",
            "description",
            "location",
            "start_at",
            "end_at",
            "capacity",
            "status",
            "registration_count",
            "is_registered",
            "spots_remaining",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("created_by", "created_at", "updated_at")

    def get_created_by_detail(self, obj):
        return ProfileSerializer(obj.created_by, context=self.context).data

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
            "created_at",
            "updated_at",
        )
        read_only_fields = ("profile", "created_at", "updated_at")

    def get_event_detail(self, obj):
        return EventSerializer(obj.event, context=self.context).data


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
