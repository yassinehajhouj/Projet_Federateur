from rest_framework.permissions import BasePermission

from .models import Role


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == Role.ADMIN)


class IsInternalService(BasePermission):
    """Appels de service à service (en-tête X-Internal-Token)."""

    def has_permission(self, request, view):
        from django.conf import settings

        token = request.headers.get("X-Internal-Token", "")
        return bool(settings.INTERNAL_TOKEN) and token == settings.INTERNAL_TOKEN
