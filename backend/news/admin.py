from django.contrib import admin

from .models import NewsComment, NewsLike, NewsPost


@admin.register(NewsPost)
class NewsPostAdmin(admin.ModelAdmin):
    list_display = ("title", "posting_style", "status", "author", "published_at")
    list_filter = ("posting_style", "status")
    search_fields = ("title", "body", "author__user__username")


@admin.register(NewsComment)
class NewsCommentAdmin(admin.ModelAdmin):
    list_display = ("post", "author", "created_at")
    search_fields = ("post__title", "author__user__username", "body")


@admin.register(NewsLike)
class NewsLikeAdmin(admin.ModelAdmin):
    list_display = ("post", "profile", "created_at")
    search_fields = ("post__title", "profile__user__username")
