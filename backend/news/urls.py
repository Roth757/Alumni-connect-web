from rest_framework.routers import DefaultRouter

from .views import NewsCommentViewSet, NewsLikeViewSet, NewsPostViewSet


router = DefaultRouter()
router.register("news/posts", NewsPostViewSet, basename="news-post")
router.register("news/comments", NewsCommentViewSet, basename="news-comment")
router.register("news/likes", NewsLikeViewSet, basename="news-like")

urlpatterns = router.urls
