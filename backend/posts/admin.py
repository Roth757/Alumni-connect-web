from django.contrib import admin

from .models import Post, PostComment, PostLike, PostMedia


admin.site.register(Post)
admin.site.register(PostMedia)
admin.site.register(PostLike)
admin.site.register(PostComment)
