from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import Connection, ConnectionRequest
from users.models import Profile


def create_user(username, email):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


class ConnectionRequestTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_sender_can_cancel_only_pending_request(self):
        sender = create_user("sender", "sender@example.com")
        recipient = create_user("recipient", "recipient@example.com")
        self.client.force_authenticate(user=sender)

        pending = ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        response = self.client.patch(
            f"/api/v1/connections/{pending.id}/",
            {"status": ConnectionRequest.Status.CANCELED},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        pending.refresh_from_db()
        self.assertEqual(pending.status, ConnectionRequest.Status.CANCELED)

        accepted = ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=create_user("recipient2", "recipient2@example.com").profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )
        response = self.client.patch(
            f"/api/v1/connections/{accepted.id}/",
            {"status": ConnectionRequest.Status.CANCELED},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_can_view_pending_requests_by_direction(self):
        viewer = create_user("viewer_conn", "viewer_conn@example.com")
        sent_pending = create_user("sent_pending", "sent_pending@example.com")
        sent_accepted = create_user("sent_accepted", "sent_accepted@example.com")
        received_pending = create_user("received_pending", "received_pending@example.com")
        self.client.force_authenticate(user=viewer)

        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=sent_pending.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        ConnectionRequest.objects.create(
            from_profile=viewer.profile,
            to_profile=sent_accepted.profile,
            status=ConnectionRequest.Status.ACCEPTED,
        )
        ConnectionRequest.objects.create(
            from_profile=received_pending.profile,
            to_profile=viewer.profile,
            status=ConnectionRequest.Status.PENDING,
        )

        response = self.client.get(
            "/api/v1/connections/",
            {"status": ConnectionRequest.Status.PENDING, "direction": "sent"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["to_profile"], sent_pending.profile.id)

        response = self.client.get(
            "/api/v1/connections/",
            {"status": ConnectionRequest.Status.PENDING, "direction": "received"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["from_profile"], received_pending.profile.id)

    def test_resend_reopens_canceled_outgoing_request(self):
        sender = create_user("sender_reopen", "sender_reopen@example.com")
        recipient = create_user("recipient_reopen", "recipient_reopen@example.com")
        self.client.force_authenticate(user=sender)

        existing = ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.CANCELED,
            message="old",
        )

        response = self.client.post(
            "/api/v1/connections/",
            {"to_profile": recipient.profile.id, "message": "new request"},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        existing.refresh_from_db()
        self.assertEqual(existing.status, ConnectionRequest.Status.PENDING)
        self.assertEqual(existing.message, "new request")
        self.assertEqual(response.data["id"], existing.id)

    def test_cannot_send_duplicate_when_incoming_is_pending(self):
        viewer = create_user("viewer_incoming", "viewer_incoming@example.com")
        sender = create_user("sender_incoming", "sender_incoming@example.com")
        ConnectionRequest.objects.create(
            from_profile=sender.profile,
            to_profile=viewer.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        self.client.force_authenticate(user=viewer)

        response = self.client.post(
            "/api/v1/connections/",
            {"to_profile": sender.profile.id, "message": "duplicate"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_accept_request_creates_active_connection_record(self):
        requester = create_user("requester_conn", "requester_conn@example.com")
        recipient = create_user("recipient_conn", "recipient_conn@example.com")
        request = ConnectionRequest.objects.create(
            from_profile=requester.profile,
            to_profile=recipient.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        self.client.force_authenticate(user=recipient)

        response = self.client.patch(
            f"/api/v1/connections/{request.id}/",
            {"status": ConnectionRequest.Status.ACCEPTED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            Connection.objects.filter(
                profile_a_id=min(requester.profile.id, recipient.profile.id),
                profile_b_id=max(requester.profile.id, recipient.profile.id),
                is_active=True,
                request=request,
            ).exists()
        )
