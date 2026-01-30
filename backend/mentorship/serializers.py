from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import MentorProfile, MentorshipFeedback, MentorshipRequest


class MentorProfileSerializer(serializers.ModelSerializer):
    profile_detail = serializers.SerializerMethodField()

    class Meta:
        model = MentorProfile
        fields = (
            "id",
            "profile",
            "profile_detail",
            "expertise",
            "bio",
            "availability",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("profile", "created_at", "updated_at")

    def get_profile_detail(self, obj):
        return ProfileSerializer(obj.profile, context=self.context).data


class MentorshipRequestSerializer(serializers.ModelSerializer):
    mentor_detail = serializers.SerializerMethodField()
    mentee_detail = serializers.SerializerMethodField()

    class Meta:
        model = MentorshipRequest
        fields = (
            "id",
            "mentor",
            "mentor_detail",
            "mentee",
            "mentee_detail",
            "message",
            "status",
            "scheduled_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("mentee", "created_at", "updated_at")

    def get_mentor_detail(self, obj):
        return MentorProfileSerializer(obj.mentor, context=self.context).data

    def get_mentee_detail(self, obj):
        return ProfileSerializer(obj.mentee, context=self.context).data


class MentorshipFeedbackSerializer(serializers.ModelSerializer):
    class Meta:
        model = MentorshipFeedback
        fields = ("id", "mentorship", "rating", "notes", "created_at")
        read_only_fields = ("created_at",)

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value
