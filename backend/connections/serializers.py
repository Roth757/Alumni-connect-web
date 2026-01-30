from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import ConnectionRequest


class ConnectionRequestSerializer(serializers.ModelSerializer):
    from_profile_detail = serializers.SerializerMethodField()
    to_profile_detail = serializers.SerializerMethodField()
    is_incoming = serializers.SerializerMethodField()

    class Meta:
        model = ConnectionRequest
        fields = (
            "id",
            "from_profile",
            "from_profile_detail",
            "to_profile",
            "to_profile_detail",
            "message",
            "status",
            "is_incoming",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("from_profile", "created_at", "updated_at")

    def get_from_profile_detail(self, obj):
        return ProfileSerializer(obj.from_profile, context=self.context).data

    def get_to_profile_detail(self, obj):
        return ProfileSerializer(obj.to_profile, context=self.context).data

    def get_is_incoming(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        return bool(profile and obj.to_profile_id == profile.id)

    def validate(self, attrs):
        request = self.context.get("request")
        if request:
            from_profile = getattr(request.user, "profile", None)
            to_profile = attrs.get("to_profile")
            if from_profile and to_profile and from_profile == to_profile:
                raise serializers.ValidationError("Cannot connect with yourself.")
        return attrs
