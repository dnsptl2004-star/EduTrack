from rest_framework.permissions import BasePermission


def require_roles(*allowed_roles):
    class RolePermission(BasePermission):
        def has_permission(self, request, view):
            return bool(
                request.user
                and getattr(request.user, 'is_authenticated', False)
                and request.user.role in allowed_roles
            )

    return RolePermission
