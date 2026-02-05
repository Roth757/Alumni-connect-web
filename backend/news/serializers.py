from rest_framework import serializers

from users.serializers import ProfileSerializer

from .models import NewsComment, NewsLike, NewsPost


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
