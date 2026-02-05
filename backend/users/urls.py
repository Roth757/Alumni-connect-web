from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views
from .viewsets import ProfileViewSet


router = DefaultRouter()
router.register("profiles", ProfileViewSet, basename="profile")

urlpatterns = [
    path("health/", views.health, name="health"),
    path("auth/register/", views.register, name="register"),
    path("auth/login/", views.login, name="login"),
    path("auth/logout/", views.logout, name="logout"),
    path("auth/me/", views.me, name="me"),
    path("profile/me/", views.profile_me, name="profile_me"),
    path("profile/me/avatar/", views.upload_profile_avatar, name="profile_avatar"),
    path("profile/me/cover/", views.upload_profile_cover, name="profile_cover"),
    path(
        "profiles/username/<str:username>/",
        views.profile_by_username,
        name="profile_by_username",
    ),
    path("profiles/<int:profile_id>/stats/", views.profile_stats, name="profile_stats"),
    path("profiles/<int:profile_id>/posts/", views.profile_posts, name="profile_posts"),
]

urlpatterns += router.urls
