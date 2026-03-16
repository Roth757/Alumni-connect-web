from io import BytesIO
from unittest.mock import patch

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient, APITestCase

from api.models import HiddenPost, Post, PostMedia, PostReport
from users.models import Profile


def create_user(username, email, role=Profile.Role.ALUMNI):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=role,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


def build_image_file(name="photo.png"):
    buffer = BytesIO()
    image = Image.new("RGB", (20, 20), color=(255, 0, 0))
    image.save(buffer, format="PNG")
    return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


class FakePostMediaStorage:
    def __init__(self):
        self.upload_calls = []

    def upload_bytes(self, *, key, content, content_type):
        self.upload_calls.append(
            {
                "key": key,
                "size": len(content),
                "content_type": content_type,
            }
        )
        return type("UploadedMedia", (), {"key": key, "url": self.build_public_url(key)})()

    def build_public_url(self, key):
        return f"https://cdn.example.com/{key}"

    def build_access_url(self, key):
        return self.build_public_url(key)


class PostApiTests(APITestCase):
    def setUp(self):
        self.client = APIClient()

    def test_feed_requires_auth(self):
        response = self.client.get("/api/v1/feed/")
        self.assertEqual(response.status_code, 401)

    def test_visibility_filtering(self):
        author = create_user("author", "author@example.com")
        viewer = create_user("viewer", "viewer@example.com")
        author_profile = author.profile
        viewer_profile = viewer.profile

        public_post = Post.objects.create(
            author=author_profile,
            type=Post.Type.POST,
            text="Public post",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )
        alumni_post = Post.objects.create(
            author=author_profile,
            type=Post.Type.POST,
            text="Alumni post",
            visibility=Post.Visibility.ALUMNI,
            status=Post.Status.PUBLISHED,
        )
        private_post = Post.objects.create(
            author=author_profile,
            type=Post.Type.POST,
            text="Private post",
            visibility=Post.Visibility.PRIVATE,
            status=Post.Status.PUBLISHED,
        )
        viewer_private = Post.objects.create(
            author=viewer_profile,
            type=Post.Type.POST,
            text="Viewer private",
            visibility=Post.Visibility.PRIVATE,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=viewer)
        response = self.client.get("/api/v1/feed/")
        self.assertEqual(response.status_code, 200)
        results = response.data.get("results", [])
        ids = {item["id"] for item in results}
        self.assertIn(public_post.id, ids)
        self.assertIn(alumni_post.id, ids)
        self.assertNotIn(private_post.id, ids)
        self.assertIn(viewer_private.id, ids)
        public_post_data = next(
            (item for item in results if item["id"] == public_post.id),
            None,
        )
        self.assertIsNotNone(public_post_data)
        self.assertFalse(public_post_data["viewer"]["canEdit"])
        self.assertFalse(public_post_data["viewer"]["canDelete"])
        if results:
            author_detail = results[0].get("author_detail", {})
            self.assertIn("avatar_version", author_detail)

    def test_publish_flow(self):
        author = create_user("writer", "writer@example.com")
        draft = Post.objects.create(
            author=author.profile,
            type=Post.Type.ARTICLE,
            article_title="Draft title",
            article_content={"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": "Hello"}]}]},
            visibility=Post.Visibility.ALUMNI,
            status=Post.Status.DRAFT,
        )

        self.client.force_authenticate(user=author)
        response = self.client.post(f"/api/v1/articles/{draft.id}/publish/")
        self.assertEqual(response.status_code, 200)
        draft.refresh_from_db()
        self.assertEqual(draft.status, Post.Status.PUBLISHED)

        feed_response = self.client.get("/api/v1/feed/")
        ids = {item["id"] for item in feed_response.data.get("results", [])}
        self.assertIn(draft.id, ids)

    def test_edit_permissions_owner_vs_non_owner(self):
        owner = create_user("owner_edit", "owner_edit@example.com")
        viewer = create_user("viewer_edit", "viewer_edit@example.com")
        post = Post.objects.create(
            author=owner.profile,
            type=Post.Type.POST,
            text="Original text",
            visibility=Post.Visibility.ALUMNI,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=viewer)
        forbidden = self.client.patch(
            f"/api/v1/posts/{post.id}/",
            {"content": "Viewer cannot edit"},
            format="json",
        )
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_authenticate(user=owner)
        success = self.client.patch(
            f"/api/v1/posts/{post.id}/",
            {"content": "Owner updated content"},
            format="json",
        )
        self.assertEqual(success.status_code, 200)
        post.refresh_from_db()
        self.assertEqual(post.text, "Owner updated content")

    def test_delete_permissions_owner_vs_non_owner(self):
        owner = create_user("owner_delete", "owner_delete@example.com")
        viewer = create_user("viewer_delete", "viewer_delete@example.com")
        post = Post.objects.create(
            author=owner.profile,
            type=Post.Type.POST,
            text="Delete me",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=viewer)
        forbidden = self.client.delete(f"/api/v1/posts/{post.id}/")
        self.assertEqual(forbidden.status_code, 403)
        self.assertTrue(Post.objects.filter(id=post.id).exists())

        self.client.force_authenticate(user=owner)
        success = self.client.delete(f"/api/v1/posts/{post.id}/")
        self.assertEqual(success.status_code, 204)
        self.assertFalse(Post.objects.filter(id=post.id).exists())

    def test_admin_can_delete_other_users_post(self):
        owner = create_user("owner_delete_admin", "owner_delete_admin@example.com")
        admin = create_user(
            "admin_delete",
            "admin_delete@example.com",
            role=Profile.Role.ADMIN,
        )
        post = Post.objects.create(
            author=owner.profile,
            type=Post.Type.POST,
            text="Admin can delete me",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=admin)
        response = self.client.get("/api/v1/feed/")
        self.assertEqual(response.status_code, 200)
        post_data = next(
            (item for item in response.data.get("results", []) if item["id"] == post.id),
            None,
        )
        self.assertIsNotNone(post_data)
        self.assertFalse(post_data["viewer"]["canEdit"])
        self.assertTrue(post_data["viewer"]["canDelete"])

        delete_response = self.client.delete(f"/api/v1/posts/{post.id}/")
        self.assertEqual(delete_response.status_code, 204)
        self.assertFalse(Post.objects.filter(id=post.id).exists())

    def test_hide_excludes_post_from_feed_and_unhide_restores(self):
        author = create_user("author_hide", "author_hide@example.com")
        viewer = create_user("viewer_hide", "viewer_hide@example.com")
        post = Post.objects.create(
            author=author.profile,
            type=Post.Type.POST,
            text="Hideable post",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=viewer)
        hide_response = self.client.post(f"/api/v1/posts/{post.id}/hide/")
        self.assertEqual(hide_response.status_code, 201)
        self.assertTrue(HiddenPost.objects.filter(post=post, profile=viewer.profile).exists())

        hidden_feed = self.client.get("/api/v1/feed/")
        hidden_ids = {item["id"] for item in hidden_feed.data.get("results", [])}
        self.assertNotIn(post.id, hidden_ids)

        unhide_response = self.client.delete(f"/api/v1/posts/{post.id}/hide/")
        self.assertEqual(unhide_response.status_code, 204)
        self.assertFalse(HiddenPost.objects.filter(post=post, profile=viewer.profile).exists())

        restored_feed = self.client.get("/api/v1/feed/")
        restored_ids = {item["id"] for item in restored_feed.data.get("results", [])}
        self.assertIn(post.id, restored_ids)

    def test_report_creation_and_duplicate_guard(self):
        author = create_user("author_report", "author_report@example.com")
        viewer = create_user("viewer_report", "viewer_report@example.com")
        post = Post.objects.create(
            author=author.profile,
            type=Post.Type.POST,
            text="Reportable post",
            visibility=Post.Visibility.PUBLIC,
            status=Post.Status.PUBLISHED,
        )

        self.client.force_authenticate(user=viewer)
        first_report = self.client.post(
            f"/api/v1/posts/{post.id}/report/",
            {"reason": "spam", "details": "Looks suspicious"},
            format="json",
        )
        self.assertEqual(first_report.status_code, 201)
        self.assertEqual(PostReport.objects.filter(post=post, reporter=viewer.profile).count(), 1)

        duplicate_report = self.client.post(
            f"/api/v1/posts/{post.id}/report/",
            {"reason": "spam", "details": "Still suspicious"},
            format="json",
        )
        self.assertEqual(duplicate_report.status_code, 400)
        self.assertEqual(
            duplicate_report.data.get("detail"),
            "You already reported this post.",
        )
        self.assertEqual(PostReport.objects.filter(post=post, reporter=viewer.profile).count(), 1)

    @patch("posts.views.get_post_media_storage")
    def test_upload_media_uses_object_storage(self, mock_get_storage):
        author = create_user("author_upload", "author_upload@example.com")
        storage = FakePostMediaStorage()
        mock_get_storage.return_value = storage

        self.client.force_authenticate(user=author)
        response = self.client.post(
            "/api/v1/uploads/",
            {"file": build_image_file()},
            format="multipart",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data.get("type"), "image")
        self.assertEqual(response.data.get("mime_type"), "image/png")
        self.assertTrue(
            response.data.get("media_key", "").startswith(f"posts/{author.profile.id}/")
        )
        self.assertEqual(storage.upload_calls[0]["content_type"], "image/png")

    @patch("posts.serializers.get_post_media_storage")
    @patch("posts.views.get_post_media_storage")
    def test_create_post_with_media_key_persists_metadata(
        self,
        mock_view_storage,
        mock_serializer_storage,
    ):
        author = create_user("author_media", "author_media@example.com")
        storage = FakePostMediaStorage()
        mock_view_storage.return_value = storage
        mock_serializer_storage.return_value = storage

        media_key = f"posts/{author.profile.id}/abc123.png"
        payload = {
            "text": "Post with uploaded media",
            "media": [
                {
                    "type": "image",
                    "media_key": media_key,
                    "mime_type": "image/png",
                    "file_size": 12345,
                    "width": 1200,
                    "height": 630,
                }
            ],
        }

        self.client.force_authenticate(user=author)
        response = self.client.post("/api/v1/posts/", payload, format="json")

        self.assertEqual(response.status_code, 201)
        post = Post.objects.get(id=response.data["id"])
        media = PostMedia.objects.get(post=post)
        self.assertEqual(media.media_key, media_key)
        self.assertEqual(media.url, f"https://cdn.example.com/{media_key}")
        self.assertEqual(media.mime_type, "image/png")
        self.assertEqual(media.file_size, 12345)
        self.assertEqual(media.width, 1200)
        self.assertEqual(media.height, 630)

    @patch("posts.views.get_post_media_storage")
    def test_create_post_rejects_media_key_from_other_profile(self, mock_get_storage):
        author = create_user("author_owner", "author_owner@example.com")
        other = create_user("author_other", "author_other@example.com")
        mock_get_storage.return_value = FakePostMediaStorage()

        self.client.force_authenticate(user=author)
        response = self.client.post(
            "/api/v1/posts/",
            {
                "text": "Bad key",
                "media": [
                    {
                        "type": "image",
                        "media_key": f"posts/{other.profile.id}/foreign.png",
                    }
                ],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertIn("media", response.data)
