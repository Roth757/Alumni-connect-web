from rest_framework import serializers

from api.sanitizers import (
    extract_plain_text_from_rich_text,
    json_size,
    sanitize_rich_text,
)
from users.serializers import ProfileSerializer

from .models import NewsComment, NewsLike, NewsPost


MAX_RICH_TEXT_SIZE = 200_000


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
            "body_rich",
            "posting_style",
            "status",
            "published_at",
            "like_count",
            "comment_count",
            "is_liked",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("author", "published_at", "created_at", "updated_at")

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        if "body_rich" in attrs:
            rich_payload = sanitize_rich_text(attrs.get("body_rich"))
            if rich_payload:
                rich_size = json_size(rich_payload)
                if rich_size is None or rich_size > MAX_RICH_TEXT_SIZE:
                    raise serializers.ValidationError(
                        {"body_rich": "Body content is too large."}
                    )
            attrs["body_rich"] = rich_payload
            rich_plain = extract_plain_text_from_rich_text(rich_payload)
            if rich_plain:
                attrs["body"] = rich_plain

        body = str(attrs.get("body", getattr(instance, "body", "")) or "").strip()
        if not body:
            raise serializers.ValidationError({"body": "Body content is required."})
        return attrs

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
