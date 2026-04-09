from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from admin_panel.models import AdminAuditLog
from connections.models import ConnectionRequest
from posts.models import Post
from users.models import Profile, UserSession, UserSettings


def create_user(username, email, role=Profile.Role.ALUMNI):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


class AdminUserDeletionTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_admin_delete_permanently_removes_user_and_related_records(self):
        admin_user = create_user(
            "admin_delete",
            "admin_delete@example.com",
            role=Profile.Role.ADMIN,
        )
        target_user = create_user("target_delete", "target_delete@example.com")
        peer_user = create_user("peer_delete", "peer_delete@example.com")

        target_profile_id = target_user.profile.id
        target_user_id = target_user.id

        UserSettings.objects.create(user=target_user)
        UserSession.objects.create(user=target_user, session_key="target-session-key")
        ConnectionRequest.objects.create(
            from_profile=target_user.profile,
            to_profile=peer_user.profile,
            status=ConnectionRequest.Status.PENDING,
        )
        Post.objects.create(
            author=target_user.profile,
            type=Post.Type.POST,
            text="Delete me",
            visibility=Post.Visibility.ALUMNI,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=admin_user)
        response = self.client.delete(f"/api/v1/admin/users/{target_profile_id}/")

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(User.objects.filter(id=target_user_id).exists())
        self.assertFalse(Profile.objects.filter(id=target_profile_id).exists())
        self.assertFalse(UserSettings.objects.filter(user_id=target_user_id).exists())
        self.assertFalse(UserSession.objects.filter(user_id=target_user_id).exists())
        self.assertFalse(ConnectionRequest.objects.filter(from_profile_id=target_profile_id).exists())
        self.assertFalse(Post.objects.filter(author_id=target_profile_id).exists())

        audit = AdminAuditLog.objects.get(action="delete_user", target_id=str(target_profile_id))
        self.assertEqual(audit.result, AdminAuditLog.Result.SUCCESS)
        self.assertEqual(audit.metadata["deleted_profile_id"], target_profile_id)
        self.assertEqual(audit.metadata["deleted_user_id"], target_user_id)
        self.assertEqual(audit.metadata["deleted_username"], "target_delete")

    def test_admin_cannot_delete_own_account(self):
        admin_user = create_user(
            "self_admin_delete",
            "self_admin_delete@example.com",
            role=Profile.Role.ADMIN,
        )
        self.client.force_authenticate(user=admin_user)

        response = self.client.delete(f"/api/v1/admin/users/{admin_user.profile.id}/")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(id=admin_user.id).exists())
        self.assertTrue(Profile.objects.filter(id=admin_user.profile.id).exists())
