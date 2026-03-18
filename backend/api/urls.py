from django.urls import include, path

urlpatterns = [
    path("", include("users.urls")),
    path("", include("connections.urls")),
    path("", include("messaging.urls")),
    path("", include("news.urls")),
    path("", include("events.urls")),
    path("", include("jobs.urls")),
    path("", include("mentorship.urls")),
    path("", include("csr.urls")),
    path("", include("partners.urls")),
    path("", include("posts.urls")),
    path("", include("admin_panel.urls")),
]
