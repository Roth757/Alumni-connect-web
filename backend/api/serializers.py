from django.contrib.auth.models import User
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework import serializers

from user.models import Profile

from .models import (
    ConnectionRequest,
    Conversation,
    CsrDonation,
    CsrInitiative,
    CsrVolunteerSignup,
    DiscountOffer,
    Event,
    EventRegistration,
    JobApplication,
    JobPost,
    MentorProfile,
    MentorshipFeedback,
    MentorshipRequest,
    Message,
    NewsComment,
    NewsLike,
    NewsPost,
    Notification,
    Post,
    PostComment,
    PostMedia,
    OfferFavorite,
    OfferRedemption,
    Partner,
)


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "first_name", "last_name")


class ProfileSerializer(serializers.ModelSerializer):
    user = UserSummarySerializer(read_only=True)

    class Meta:
        model = Profile
        fields = (
            "id",
            "user",
            "role",
            "approval_status",
            "program",
            "graduation_year",
            "current_occupation",
            "contact_email",
            "contact_phone",
            "bio",
            "profile_picture_url",
            "cover_photo_url",
        )
        read_only_fields = ("role", "approval_status")

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not request:
            return data
        viewer_profile = getattr(request.user, "profile", None)
        is_admin = viewer_profile and viewer_profile.role in {
            Profile.Role.ADMIN,
            Profile.Role.MODERATOR,
        }
        is_self = viewer_profile and viewer_profile.id == instance.id
        is_connected = False
        if viewer_profile and not is_self:
            is_connected = ConnectionRequest.objects.filter(
                Q(from_profile=viewer_profile, to_profile=instance)
                | Q(from_profile=instance, to_profile=viewer_profile),
                status=ConnectionRequest.Status.ACCEPTED,
            ).exists()
        if not is_admin and not is_self and not is_connected:
            data["contact_email"] = ""
            data["contact_phone"] = ""
        return data


class ProfileAdminSerializer(ProfileSerializer):
    class Meta(ProfileSerializer.Meta):
        fields = ProfileSerializer.Meta.fields + (
            "directory_visibility",
            "share_email",
            "share_phone",
            "allow_messages",
            "notify_email",
            "notify_sms",
            "notify_in_app",
            "terms_accepted_at",
            "privacy_policy_accepted_at",
        )
        read_only_fields = ()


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


class ConversationSerializer(serializers.ModelSerializer):
    participants_detail = serializers.SerializerMethodField()

    class Meta:
        model = Conversation
        fields = ("id", "participants", "participants_detail", "created_at")
        read_only_fields = ("created_at",)

    def get_participants_detail(self, obj):
        return ProfileSerializer(
            obj.participants.all(), many=True, context=self.context
        ).data


class MessageSerializer(serializers.ModelSerializer):
    sender_detail = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = (
            "id",
            "conversation",
            "sender",
            "sender_detail",
            "body",
            "is_flagged",
            "flag_reason",
            "created_at",
        )
        read_only_fields = ("sender", "created_at")

    def get_sender_detail(self, obj):
        return ProfileSerializer(obj.sender, context=self.context).data


class NewsPostSerializer(serializers.ModelSerializer):
    author_detail = serializers.SerializerMethodField()
    like_count = serializers.SerializerMethodField()
    comment_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()

    class Meta:
        model = NewsPost
        fields = (
            "id",
            "author",
            "author_detail",
            "title",
            "body",
            "status",
            "published_at",
            "like_count",
            "comment_count",
            "is_liked",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("author", "published_at", "created_at", "updated_at")

    def get_author_detail(self, obj):
        return ProfileSerializer(obj.author, context=self.context).data

    def get_like_count(self, obj):
        return obj.likes.count()

    def get_comment_count(self, obj):
        return obj.comments.count()

    def get_is_liked(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.likes.filter(profile=profile).exists()


class NewsCommentSerializer(serializers.ModelSerializer):
    author_detail = serializers.SerializerMethodField()

    class Meta:
        model = NewsComment
        fields = (
            "id",
            "post",
            "author",
            "author_detail",
            "body",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("author", "created_at", "updated_at")

    def get_author_detail(self, obj):
        return ProfileSerializer(obj.author, context=self.context).data


class NewsLikeSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsLike
        fields = ("id", "post", "profile", "created_at")
        read_only_fields = ("profile", "created_at")


class PostMediaSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostMedia
        fields = ("id", "type", "url", "width", "height", "created_at")


class PostSerializer(serializers.ModelSerializer):
    author_detail = serializers.SerializerMethodField()
    media = PostMediaSerializer(many=True, read_only=True)
    stats = serializers.SerializerMethodField()
    viewer = serializers.SerializerMethodField()

    class Meta:
        model = Post
        fields = (
            "id",
            "author",
            "author_detail",
            "type",
            "text",
            "article_title",
            "article_content",
            "cover_image_url",
            "visibility",
            "status",
            "media",
            "stats",
            "viewer",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("author", "created_at", "updated_at")

    def get_author_detail(self, obj):
        return ProfileSerializer(obj.author, context=self.context).data

    def get_stats(self, obj):
        like_count = getattr(obj, "like_count", None)
        comment_count = getattr(obj, "comment_count", None)
        if like_count is None:
            like_count = obj.likes.count()
        if comment_count is None:
            comment_count = obj.comments.count()
        return {
            "likeCount": like_count,
            "commentCount": comment_count,
            "shareCount": 0,
        }

    def get_viewer(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        liked = False
        if profile:
            liked = obj.likes.filter(profile=profile).exists()
        return {
            "liked": liked,
            "canEdit": bool(profile and obj.author_id == profile.id),
        }


class PostCommentSerializer(serializers.ModelSerializer):
    postId = serializers.IntegerField(source="post_id", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    author = serializers.SerializerMethodField()
    canDelete = serializers.SerializerMethodField(method_name="get_can_delete")

    class Meta:
        model = PostComment
        fields = ("id", "postId", "content", "createdAt", "author", "canDelete")

    def get_author(self, obj):
        profile = obj.profile
        name = f"{profile.user.first_name} {profile.user.last_name}".strip()
        if not name:
            name = profile.user.get_username()
        return {
            "id": profile.id,
            "name": name,
            "avatarUrl": profile.profile_picture_url,
        }

    def get_can_delete(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        return bool(profile and obj.profile_id == profile.id)


class PostCommentInputSerializer(serializers.Serializer):
    content = serializers.CharField(max_length=500)

    def validate_content(self, value):
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError("Comment cannot be empty.")
        return trimmed


class PostMediaInputSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=PostMedia.MediaType.choices)
    url = serializers.URLField()
    width = serializers.IntegerField(required=False, allow_null=True)
    height = serializers.IntegerField(required=False, allow_null=True)


class PostCreateSerializer(serializers.Serializer):
    text = serializers.CharField(required=False, allow_blank=True, max_length=3000)
    visibility = serializers.ChoiceField(
        choices=Post.Visibility.choices, default=Post.Visibility.ALUMNI
    )
    media = PostMediaInputSerializer(many=True, required=False)

    def validate(self, attrs):
        text = (attrs.get("text") or "").strip()
        media = attrs.get("media", [])
        if not text and not media:
            raise serializers.ValidationError(
                {"text": "Add text or at least one media item."}
            )
        return attrs


class PostUpdateSerializer(serializers.Serializer):
    text = serializers.CharField(required=False, allow_blank=True, max_length=3000)
    visibility = serializers.ChoiceField(
        choices=Post.Visibility.choices, required=False
    )
    article_title = serializers.CharField(
        required=False, allow_blank=True, max_length=150
    )
    article_content = serializers.JSONField(required=False, allow_null=True)
    cover_image_url = serializers.URLField(required=False, allow_blank=True, allow_null=True)


class ArticleDraftSerializer(serializers.Serializer):
    article_title = serializers.CharField(
        required=False, allow_blank=True, max_length=150
    )
    article_content = serializers.JSONField(required=False, allow_null=True)
    cover_image_url = serializers.URLField(required=False, allow_blank=True, allow_null=True)
    visibility = serializers.ChoiceField(
        choices=Post.Visibility.choices, default=Post.Visibility.ALUMNI
    )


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


class JobPostSerializer(serializers.ModelSerializer):
    employer_detail = serializers.SerializerMethodField()
    application_count = serializers.SerializerMethodField()
    has_applied = serializers.SerializerMethodField()
    is_open = serializers.SerializerMethodField()

    class Meta:
        model = JobPost
        fields = (
            "id",
            "employer",
            "employer_detail",
            "title",
            "company",
            "location",
            "description",
            "status",
            "expires_at",
            "application_count",
            "has_applied",
            "is_open",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("employer", "created_at", "updated_at")

    def get_employer_detail(self, obj):
        return ProfileSerializer(obj.employer, context=self.context).data

    def get_application_count(self, obj):
        return obj.applications.count()

    def get_has_applied(self, obj):
        request = self.context.get("request")
        profile = getattr(request.user, "profile", None) if request else None
        if not profile:
            return False
        return obj.applications.filter(applicant=profile).exists()

    def get_is_open(self, obj):
        if obj.status != JobPost.Status.APPROVED:
            return False
        if obj.expires_at and obj.expires_at <= timezone.now():
            return False
        return True


class JobApplicationSerializer(serializers.ModelSerializer):
    job_detail = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        fields = (
            "id",
            "job",
            "job_detail",
            "applicant",
            "resume",
            "cover_letter",
            "status",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("applicant", "created_at", "updated_at")

    def get_job_detail(self, obj):
        return JobPostSerializer(obj.job, context=self.context).data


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
