import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env', override=True)

SECRET_KEY = os.getenv('JWT_SECRET', 'edutrack_django_dev_secret_2026')
DEBUG = os.getenv('NODE_ENV', 'development') != 'production'
ALLOWED_HOSTS = ['*']

INSTALLED_APPS = [
    'django.contrib.contenttypes',
    'django.contrib.auth',
    'corsheaders',
    'rest_framework',
    'apps.auth_users',
    'apps.academics',
    'apps.operations',
    'apps.assessments',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.middleware.common.CommonMiddleware',
]

ROOT_URLCONF = 'edutrack_api.urls'
WSGI_APPLICATION = 'edutrack_api.wsgi.application'

# SQLite3 Database Configuration
_raw_sqlite = os.getenv('SQLITE_PATH', 'db.sqlite3')
SQLITE_PATH = _raw_sqlite if os.path.isabs(_raw_sqlite) else str(BASE_DIR / _raw_sqlite)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': SQLITE_PATH,
    }
}

# CORS configuration
raw_cors = os.getenv('CORS_ORIGIN', 'http://localhost:5173,http://127.0.0.1:5000,http://localhost:5000')
CORS_ALLOWED_ORIGINS = [
    o.strip() if o.strip().startswith(('http://', 'https://')) else f'https://{o.strip()}'
    for o in raw_cors.split(',')
    if o.strip()
]

CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^https://edutrack(?:-[a-z0-9-]+)?\.onrender\.com$',
    r'^https://edutrack(?:-[a-z0-9-]+)?\.vercel\.app$',
]
CORS_ALLOW_CREDENTIALS = True

# JWT configuration
JWT_SECRET = os.getenv('JWT_SECRET', SECRET_KEY)
JWT_EXPIRES_IN = os.getenv('JWT_EXPIRES_IN', '1h')

REST_FRAMEWORK = {
    'URL_FORMAT_OVERRIDE': None,
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ),
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'core.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'EXCEPTION_HANDLER': 'core.exceptions.custom_exception_handler',
    'UNAUTHENTICATED_USER': None,
}

# Serve static HTML/CSS/JS/Bootstrap frontend directly
FRONTEND_DIR = BASE_DIR.parent / 'frontend'
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = False
USE_TZ = True
