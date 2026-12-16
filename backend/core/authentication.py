import jwt
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from core.db import query


class AuthUser:
    """Lightweight authenticated user object attached to request.user."""

    def __init__(self, row):
        self.id = row['id']
        self.full_name = row['full_name']
        self.email = row['email']
        self.role = row['role']
        self.phone = row.get('phone')
        self.is_active = bool(row['is_active'])
        self.is_authenticated = True


class JWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return None

        token = auth_header[7:].strip()
        try:
            decoded = jwt.decode(token, settings.JWT_SECRET, algorithms=['HS256'])
        except jwt.PyJWTError:
            raise AuthenticationFailed('Invalid or expired authentication token')

        rows = query(
            'SELECT id, full_name, email, role, phone, is_active FROM users WHERE id = %s LIMIT 1',
            [decoded.get('userId')],
        )
        if not rows:
            raise AuthenticationFailed('User account not found')

        user = AuthUser(rows[0])
        if not user.is_active:
            raise PermissionDenied('User account is deactivated. Contact administrator.')

        return (user, token)
