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
    media_key = models.CharField(max_length=500, blank=True, default="")
    mime_type = models.CharField(max_length=100, blank=True, default="")
    file_size = models.PositiveBigIntegerField(blank=True, null=True)
    width = models.PositiveIntegerField(blank=True, null=True)
    height = models.PositiveIntegerField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_postmedia"


class HiddenPost(models.Model):
    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="hidden_entries")
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="hidden_posts"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_hiddenpost"
        constraints = [
            models.UniqueConstraint(
                fields=["post", "profile"],
                name="unique_hidden_post_pair",
            )
        ]
        indexes = [
            models.Index(
                fields=["profile", "created_at"],
                name="api_hiddenp_profile_3932e0_idx",
            ),
            models.Index(
                fields=["post", "created_at"],
                name="api_hiddenp_post_id_5e1040_idx",
            ),
        ]


class PostReport(models.Model):
    class Reason(models.TextChoices):
        SPAM = "spam", "Spam"
        HARASSMENT = "harassment", "Harassment"
        HATE = "hate", "Hate"
        NUDITY = "nudity", "Nudity"
        VIOLENCE = "violence", "Violence"
        MISINFORMATION = "misinformation", "Misinformation"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        REVIEWED = "reviewed", "Reviewed"
        DISMISSED = "dismissed", "Dismissed"

    post = models.ForeignKey(Post, on_delete=models.CASCADE, related_name="reports")
    reporter = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="post_reports_created"
    )
    reason = models.CharField(max_length=20, choices=Reason.choices)
    details = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_postreport"
        indexes = [
            models.Index(
                fields=["status", "created_at"],
                name="api_postrep_status_5bb8df_idx",
            ),
            models.Index(
                fields=["post", "created_at"],
                name="api_postrep_post_id_255003_idx",
            ),
            models.Index(
                fields=["reporter", "created_at"],
                name="api_postrep_reporte_5f0f0e_idx",
            ),
        ]
