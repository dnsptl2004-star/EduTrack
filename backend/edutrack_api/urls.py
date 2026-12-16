from pathlib import Path
from django.conf import settings
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from apps.auth_users.views import HealthView


def serve_spa(request, path_tail=''):
    dist_dir = Path(settings.FRONTEND_DIST_DIR)
    if path_tail:
        candidate = (dist_dir / path_tail).resolve()
        if str(candidate).startswith(str(dist_dir.resolve())) and candidate.is_file():
            return FileResponse(open(candidate, 'rb'))
    index_file = dist_dir / 'index.html'
    if index_file.exists():
        return FileResponse(open(index_file, 'rb'), content_type='text/html')
    raise Http404('Frontend build not found')


urlpatterns = [
    path('api/health', HealthView.as_view()),
    path('api/', include('apps.auth_users.urls')),
    path('api/', include('apps.academics.urls')),
    path('api/', include('apps.operations.urls')),
    path('api/', include('apps.assessments.urls')),
    re_path(r'^(?!api(?:/|$))(?P<path_tail>.*)$', serve_spa),
]
