from django.contrib.auth.models import User
from rest_framework.test import APIClient, APITestCase

from api.models import Post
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
