from rest_framework import serializers

from users.models import Profile
from users.serializers import ProfileSerializer

from .media_storage import MediaStorageError, get_post_media_storage
from .models import Post, PostComment, PostMedia, PostReport


class PostMediaSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = PostMedia
        fields = (
            "id",
            "type",
            "url",
            "media_key",
            "mime_type",
            "file_size",
            "width",
            "height",
            "created_at",
        )

    def get_url(self, obj):
        if not obj.media_key:
            return obj.url
        try:
            return get_post_media_storage().build_access_url(obj.media_key)
        except MediaStorageError:
            return obj.url


class PostSerializer(serializers.ModelSerializer):
    author_detail = serializers.SerializerMethodField()
    media = PostMediaSerializer(many=True, read_only=True)
    stats = serializers.SerializerMethodField()
    viewer = serializers.SerializerMethodField()
    posting_style = serializers.SerializerMethodField()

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
            "posting_style",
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
        can_edit = False
        can_delete = False
        if profile:
            liked = obj.likes.filter(profile=profile).exists()
            can_edit = obj.author_id == profile.id
            can_delete = can_edit or profile.role in {
                Profile.Role.ADMIN,
                Profile.Role.MODERATOR,
            }
        return {
            "liked": liked,
            "canEdit": can_edit,
            "canDelete": can_delete,
        }

    def get_posting_style(self, _obj):
        return "feed"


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
            "avatarVersion": profile.avatar_version,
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
    media_key = serializers.CharField(max_length=500)
    mime_type = serializers.CharField(
        required=False, allow_blank=True, allow_null=True, max_length=100
    )
    file_size = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    width = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    height = serializers.IntegerField(required=False, allow_null=True, min_value=1)

    def validate_media_key(self, value):
        key = value.strip().lstrip("/")
        if not key or ".." in key or "\\" in key:
            raise serializers.ValidationError("Invalid media key.")
        return key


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
    content = serializers.CharField(required=False, allow_blank=True, max_length=3000)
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


class PostReportInputSerializer(serializers.Serializer):
    reason = serializers.ChoiceField(choices=PostReport.Reason.choices)
    details = serializers.CharField(required=False, allow_blank=True, max_length=2000)

    def validate_details(self, value):
        return value.strip()


class PostReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = PostReport
        fields = ("id", "post", "reporter", "reason", "details", "status", "created_at")
        read_only_fields = ("post", "reporter", "status", "created_at")
