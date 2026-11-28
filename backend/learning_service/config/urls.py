from django.conf import settings
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve


def health(_request):
    return JsonResponse({"service": "learning", "status": "ok"})


urlpatterns = [
    path("health/", health),
    path("api/learning/", include("courses.urls")),
    # Les médias (images de cours) sont servis ici ; en production : stockage objet / CDN.
    re_path(r"^media/(?P<path>course_images/.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
