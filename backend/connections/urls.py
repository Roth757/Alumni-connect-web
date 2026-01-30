from django.urls import path
from rest_framework.routers import DefaultRouter

from . import views


router = DefaultRouter()
router.register("connections", views.ConnectionRequestViewSet, basename="connection")

urlpatterns = [
    path("connections/status/<int:profile_id>/", views.connection_status, name="connection_status"),
]

urlpatterns += router.urls
