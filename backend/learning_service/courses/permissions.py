from django.conf import settings
from rest_framework.permissions import BasePermission


class IsTeacherOrAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role in ("TEACHER", "ADMIN"))


class IsAdminRole(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == "ADMIN")


class IsInternalService(BasePermission):
    def has_permission(self, request, view):
        token = request.headers.get("X-Internal-Token", "")
        return bool(settings.INTERNAL_TOKEN) and token == settings.INTERNAL_TOKEN
