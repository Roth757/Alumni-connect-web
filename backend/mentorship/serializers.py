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
    conversation_id = serializers.SerializerMethodField()
    connection_id = serializers.IntegerField(read_only=True)
    is_active = serializers.SerializerMethodField()
    has_feedback = serializers.SerializerMethodField()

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
            "scheduled_timezone",
            "scheduled_location",
            "session_duration_minutes",
            "schedule_note",
            "approved_at",
            "approved_by",
            "completed_at",
            "completed_by",
            "connection_id",
            "conversation_id",
            "is_active",
            "has_feedback",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "mentee",
            "approved_at",
            "approved_by",
            "completed_at",
            "completed_by",
            "connection_id",
            "conversation_id",
            "is_active",
            "has_feedback",
            "created_at",
            "updated_at",
        )

    def get_mentor_detail(self, obj):
        return MentorProfileSerializer(obj.mentor, context=self.context).data

    def get_mentee_detail(self, obj):
        return ProfileSerializer(obj.mentee, context=self.context).data

    def get_conversation_id(self, obj):
        return str(obj.conversation_id) if obj.conversation_id else None

    def get_is_active(self, obj):
        return obj.status in {
            MentorshipRequest.Status.APPROVED,
            MentorshipRequest.Status.SCHEDULED,
        }

    def get_has_feedback(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return obj.feedback_entries.exists()
        return obj.feedback_entries.filter(author=profile).exists()


class MentorshipFeedbackSerializer(serializers.ModelSerializer):
    author_detail = serializers.SerializerMethodField()
    mentorship_detail = serializers.SerializerMethodField()

    class Meta:
        model = MentorshipFeedback
        fields = (
            "id",
            "mentorship",
            "mentorship_detail",
            "author",
            "author_detail",
            "rating",
            "notes",
            "created_at",
        )
        read_only_fields = ("author", "created_at")

    def validate_rating(self, value):
        if value < 1 or value > 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value

    def get_author_detail(self, obj):
        return ProfileSerializer(obj.author, context=self.context).data

    def get_mentorship_detail(self, obj):
        return MentorshipRequestSerializer(obj.mentorship, context=self.context).data


class MentorshipScheduleSerializer(serializers.Serializer):
    scheduled_at = serializers.DateTimeField()
    scheduled_timezone = serializers.CharField(
        max_length=80, required=False, allow_blank=True
    )
    scheduled_location = serializers.CharField(
        max_length=255, required=False, allow_blank=True
    )
    session_duration_minutes = serializers.IntegerField(
        required=False, allow_null=True, min_value=15, max_value=600
    )
    schedule_note = serializers.CharField(required=False, allow_blank=True, max_length=2000)
