from pathlib import Path
from django.conf import settings
from django.http import FileResponse, Http404
from django.urls import include, path, re_path
from apps.auth_users.views import HealthView


def serve_frontend(request, path_tail=''):
    frontend_dir = Path(settings.FRONTEND_DIR).resolve()
    if path_tail:
        candidate = (frontend_dir / path_tail).resolve()
        if str(candidate).startswith(str(frontend_dir)) and candidate.is_file():
            return FileResponse(open(candidate, 'rb'))
    index_file = frontend_dir / 'index.html'
    if index_file.exists():
        return FileResponse(open(index_file, 'rb'), content_type='text/html')
    raise Http404('Frontend not found')


urlpatterns = [
    path('api/health', HealthView.as_view()),
    path('api/', include('apps.auth_users.urls')),
    path('api/', include('apps.academics.urls')),
    path('api/', include('apps.operations.urls')),
    path('api/', include('apps.assessments.urls')),
    re_path(r'^(?!api(?:/|$))(?P<path_tail>.*)$', serve_frontend),
]
