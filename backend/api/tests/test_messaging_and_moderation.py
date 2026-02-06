from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import ConnectionRequest, Conversation, Message, MessageReport, Post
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

    def test_blocked_user_cannot_send_messages(self):
        sender = create_user("sender4", "sender4@example.com")
        recipient = create_user("recipient4", "recipient4@example.com")
        ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        self.client.force_authenticate(user=sender)
        conversation_response = self.client.post(
            "/api/v1/conversations/",
            {"participants": [recipient.profile.id]},
            format="json",
        )
        self.assertEqual(conversation_response.status_code, 201)
        conversation_id = conversation_response.data["id"]

        self.client.force_authenticate(user=recipient)
        block_response = self.client.post(
            "/api/v1/profile-blocks/",
            {"blocked": sender.profile.id, "reason": "spam"},
            format="json",
        )
        self.assertEqual(block_response.status_code, 201)

        self.client.force_authenticate(user=sender)
        message_response = self.client.post(
            "/api/v1/messages/",
            {"conversation": conversation_id, "body": "Are you there?"},
            format="json",
        )
        self.assertEqual(message_response.status_code, 403)

    def test_user_can_report_message_for_moderation(self):
        sender = create_user("sender5", "sender5@example.com")
        recipient = create_user("recipient5", "recipient5@example.com")
        ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        self.client.force_authenticate(user=sender)
        conversation_response = self.client.post(
            "/api/v1/conversations/",
            {"participants": [recipient.profile.id]},
            format="json",
        )
        conversation_id = conversation_response.data["id"]
        message_response = self.client.post(
            "/api/v1/messages/",
            {"conversation": conversation_id, "body": "Offensive message"},
            format="json",
        )
        self.assertEqual(message_response.status_code, 201)
        message_id = message_response.data["id"]

        self.client.force_authenticate(user=recipient)
        report_response = self.client.post(
            "/api/v1/message-reports/",
            {
                "message": message_id,
                "reason_code": "harassment",
                "details": "Inappropriate language",
            },
            format="json",
        )
        self.assertEqual(report_response.status_code, 201)

        message = Message.objects.get(id=message_id)
        self.assertTrue(message.is_flagged)
        self.assertEqual(message.moderation_status, Message.ModerationStatus.FLAGGED)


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

    def test_assigned_moderator_can_review_flagged_reports(self):
        sender = create_user("sender6", "sender6@example.com")
        recipient = create_user("recipient6", "recipient6@example.com")
        moderator = create_user(
            "mod1",
            "mod1@example.com",
            role=Profile.Role.MODERATOR,
        )
        admin = create_user("admin2", "admin2@example.com", role=Profile.Role.ADMIN)
        ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )

        self.client.force_authenticate(user=sender)
        conversation_response = self.client.post(
            "/api/v1/conversations/",
            {"participants": [recipient.profile.id]},
            format="json",
        )
        conversation_id = conversation_response.data["id"]
        message_response = self.client.post(
            "/api/v1/messages/",
            {"conversation": conversation_id, "body": "Flag this"},
            format="json",
        )
        message_id = message_response.data["id"]

        self.client.force_authenticate(user=recipient)
        report_response = self.client.post(
            "/api/v1/message-reports/",
            {"message": message_id, "reason_code": "spam", "details": "spam text"},
            format="json",
        )
        report_id = report_response.data["id"]

        self.client.force_authenticate(user=moderator)
        unassigned_review_response = self.client.patch(
            f"/api/v1/message-reports/{report_id}/",
            {"status": "under_review"},
            format="json",
        )
        self.assertEqual(unassigned_review_response.status_code, 403)

        self.client.force_authenticate(user=admin)
        assign_response = self.client.post(
            "/api/v1/moderation-assignments/",
            {"moderator": moderator.profile.id, "is_active": True, "notes": "Queue owner"},
            format="json",
        )
        self.assertIn(assign_response.status_code, [200, 201])

        self.client.force_authenticate(user=moderator)
        assigned_review_response = self.client.patch(
            f"/api/v1/message-reports/{report_id}/",
            {"status": "under_review"},
            format="json",
        )
        self.assertEqual(assigned_review_response.status_code, 200)
        report = MessageReport.objects.get(id=report_id)
        self.assertEqual(report.status, MessageReport.Status.UNDER_REVIEW)
