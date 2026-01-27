from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [
        ("api", "0004_alter_newspost_author_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="Post",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("type", models.CharField(choices=[("post", "Post"), ("article", "Article")], default="post", max_length=20)),
                ("text", models.TextField(blank=True, null=True)),
                ("article_title", models.CharField(blank=True, max_length=150, null=True)),
                ("article_content", models.JSONField(blank=True, null=True)),
                ("cover_image_url", models.URLField(blank=True, null=True)),
                ("visibility", models.CharField(choices=[("public", "Public"), ("alumni", "Alumni"), ("private", "Private")], default="alumni", max_length=20)),
                ("status", models.CharField(choices=[("draft", "Draft"), ("published", "Published")], default="published", max_length=20)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("author", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="posts", to="user.profile")),
            ],
            options={
                "indexes": [
                    models.Index(fields=["status", "visibility", "-created_at"], name="api_post_status__ea09fa_idx"),
                    models.Index(fields=["author", "-created_at"], name="api_post_author__69f2fd_idx"),
                ],
            },
        ),
        migrations.CreateModel(
            name="PostMedia",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("type", models.CharField(choices=[("image", "Image"), ("video", "Video")], max_length=10)),
                ("url", models.URLField()),
                ("width", models.PositiveIntegerField(blank=True, null=True)),
                ("height", models.PositiveIntegerField(blank=True, null=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("post", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="media", to="api.post")),
            ],
        ),
    ]
