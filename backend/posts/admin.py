from django.contrib import admin

from .models import HiddenPost, Post, PostComment, PostLike, PostMedia, PostReport


admin.site.register(Post)
admin.site.register(PostMedia)
admin.site.register(PostLike)
admin.site.register(PostComment)
admin.site.register(HiddenPost)
admin.site.register(PostReport)
