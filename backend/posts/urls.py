from django.urls import path

from . import views


urlpatterns = [
    path("posts/", views.create_post, name="post-create"),
    path("posts/<int:post_id>/", views.post_detail, name="post-detail"),
    path("posts/<int:post_id>/hide/", views.hide_post, name="post-hide"),
    path("posts/<int:post_id>/report/", views.report_post, name="post-report"),
    path("posts/<int:post_id>/like/", views.toggle_post_like, name="post-like"),
    path("posts/<int:post_id>/comments/", views.post_comments, name="post-comments"),
    path("comments/<int:comment_id>/", views.delete_post_comment, name="post-comment-delete"),
    path("articles/", views.create_article, name="article-create"),
    path("articles/<int:post_id>/", views.update_article, name="article-update"),
    path("articles/<int:post_id>/publish/", views.publish_article, name="article-publish"),
    path("articles/drafts/", views.article_drafts, name="article-drafts"),
    path("feed/", views.feed, name="feed"),
    path("uploads/", views.upload_media, name="upload-media"),
]
