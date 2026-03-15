from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import HiddenPost, Post, PostReport
from users.models import Profile


def create_user(username, email):
    user = User.objects.create_user(username=username, email=email, password="pass1234")
    Profile.objects.create(
        user=user,
        role=Profile.Role.ALUMNI,
        approval_status=Profile.ApprovalStatus.APPROVED,
    )
    return user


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
