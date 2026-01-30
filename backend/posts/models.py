from django.db import models

from users.models import Profile


class Post(models.Model):
    class Type(models.TextChoices):
        POST = "post", "Post"
        ARTICLE = "article", "Article"

    class Visibility(models.TextChoices):
        PUBLIC = "public", "Public"
        ALUMNI = "alumni", "Alumni"
        PRIVATE = "private", "Private"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    author = models.ForeignKey(Profile, on_delete=models.CASCADE, related_name="posts")
    type = models.CharField(max_length=20, choices=Type.choices, default=Type.POST)
    text = models.TextField(blank=True, null=True)
    article_title = models.CharField(max_length=150, blank=True, null=True)
    article_content = models.JSONField(blank=True, null=True)
    cover_image_url = models.URLField(blank=True, null=True)
    visibility = models.CharField(
        max_length=20, choices=Visibility.choices, default=Visibility.ALUMNI
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PUBLISHED
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_post"
        indexes = [
            models.Index(fields=["status", "visibility", "-created_at"]),
            models.Index(fields=["author", "-created_at"]),
        ]


class PostLike(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="likes")
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="post_likes"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_postlike"
        constraints = [
            models.UniqueConstraint(
                fields=["post", "profile"],
                name="unique_post_like",
            )
        ]
        indexes = [models.Index(fields=["post"], name="api_postlike_post_idx")]


class PostComment(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="comments")
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="post_comments"
    )
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_postcomment"
        indexes = [
            models.Index(
                fields=["post", "created_at"],
                name="postcomment_post_created_idx",
            )
        ]


class PostMedia(models.Model):
    class MediaType(models.TextChoices):
        IMAGE = "image", "Image"
        VIDEO = "video", "Video"

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="media")
    type = models.CharField(max_length=10, choices=MediaType.choices)
    url = models.URLField()
    width = models.PositiveIntegerField(blank=True, null=True)
    height = models.PositiveIntegerField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_postmedia"
