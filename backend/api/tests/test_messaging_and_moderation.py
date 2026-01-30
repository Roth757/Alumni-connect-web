from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import ConnectionRequest, Conversation, Post
from users.models import Profile


def create_user(username, email, role=Profile.Role.ALUMNI):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


class MessagingPermissionTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_cannot_start_conversation_without_connection(self):
        sender = create_user("sender", "sender@example.com")
        recipient = create_user("recipient", "recipient@example.com")

        self.client.force_authenticate(user=sender)
        response = self.client.post(
            "/api/v1/conversations/",
            {"participants": [recipient.profile.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_can_start_conversation_with_connection_and_send_message(self):
        sender = create_user("sender2", "sender2@example.com")
        recipient = create_user("recipient2", "recipient2@example.com")
        ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        self.client.force_authenticate(user=sender)
        response = self.client.post(
            "/api/v1/conversations/",
            {"participants": [recipient.profile.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        conversation_id = response.data.get("id")
        message_response = self.client.post(
            "/api/v1/messages/",
            {"conversation": conversation_id, "body": "Hello!"},
            format="json",
        )
        self.assertEqual(message_response.status_code, 201)

    def test_message_blocked_when_not_connected(self):
        sender = create_user("sender3", "sender3@example.com")
        recipient = create_user("recipient3", "recipient3@example.com")
        conversation = Conversation.objects.create()
        conversation.participants.set([sender.profile, recipient.profile])

        self.client.force_authenticate(user=sender)
        response = self.client.post(
            "/api/v1/messages/",
            {"conversation": conversation.id, "body": "Hello!"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)


class ModerationTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_admin_can_delete_other_users_post(self):
        author = create_user("author", "author@example.com")
        admin = create_user("admin", "admin@example.com", role=Profile.Role.ADMIN)
        post = Post.objects.create(
            author=author.profile,
            type=Post.Type.POST,
            text="Flagged content",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=admin)
        response = self.client.delete(f"/api/v1/posts/{post.id}/")
        self.assertEqual(response.status_code, 204)
        self.assertFalse(Post.objects.filter(id=post.id).exists())
