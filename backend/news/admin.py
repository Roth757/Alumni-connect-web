from django.contrib import admin

from .models import NewsComment, NewsLike, NewsPost


admin.site.register(NewsPost)
admin.site.register(NewsComment)
admin.site.register(NewsLike)
