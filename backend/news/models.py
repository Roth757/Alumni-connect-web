from django.db import models

from users.models import Profile


class NewsPost(models.Model):
    class PostingStyle(models.TextChoices):
        EVENT = "event", "Event"
        FEED = "feed", "Feed"
        NEWS = "news", "News"

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"
        ARCHIVED = "archived", "Archived"

    author = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_posts"
    )
    title = models.CharField(max_length=200)
    body = models.TextField()
    body_rich = models.JSONField(blank=True, null=True)
    posting_style = models.CharField(
        max_length=20,
        choices=PostingStyle.choices,
        default=PostingStyle.NEWS,
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    published_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_newspost"
        indexes = [
            models.Index(fields=["posting_style", "status", "-published_at"]),
        ]


class NewsComment(models.Model):
    post = models.ForeignKey(
        NewsPost, on_delete=models.CASCADE, related_name="comments"
    )
    author = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_comments"
    )
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "api_newscomment"


class NewsLike(models.Model):
    post = models.ForeignKey(
        NewsPost, on_delete=models.CASCADE, related_name="likes"
    )
    profile = models.ForeignKey(
        Profile, on_delete=models.CASCADE, related_name="news_likes"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "api_newslike"
        constraints = [
            models.UniqueConstraint(
                fields=["post", "profile"],
                name="unique_news_like",
            )
        ]
