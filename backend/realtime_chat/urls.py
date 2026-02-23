from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    BlockDeleteView,
    BlockView,
    ConnectionAcceptView,
    ConnectionRequestCreateView,
    ConnectionsView,
    ConversationListView,
    ConversationMessagesView,
    ConversationReadView,
    ConversationStartView,
    LoginView,
    GoogleAuthView,
    MeView,
    RegisterView,
    ReportMessageView,
    SoftDeleteMessageView,
)


urlpatterns = [
    path("auth/register", RegisterView.as_view()),
    path("auth/login", LoginView.as_view()),
    path("auth/google", GoogleAuthView.as_view()),
    path("auth/token/refresh/", TokenRefreshView.as_view()),
    path("me", MeView.as_view()),
    path("connections", ConnectionsView.as_view()),
    path("connections/request", ConnectionRequestCreateView.as_view()),
    path("connections/<int:request_id>/accept", ConnectionAcceptView.as_view()),
    path("conversations", ConversationListView.as_view()),
    path("conversations/start", ConversationStartView.as_view()),
    path(
        "conversations/<uuid:conversation_id>/messages",
        ConversationMessagesView.as_view(),
    ),
    path("conversations/<uuid:conversation_id>/read", ConversationReadView.as_view()),
    path("reports/message", ReportMessageView.as_view()),
    path("block", BlockView.as_view()),
    path("block/<int:user_id>", BlockDeleteView.as_view()),
    path("messages/<int:message_id>/soft-delete", SoftDeleteMessageView.as_view()),
]
