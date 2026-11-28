"""Validation locale des JWT émis par le service auth (secret HS256 partagé)."""
from dataclasses import dataclass

import jwt
from django.conf import settings
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed


@dataclass
class TokenUser:
    id: int
    email: str
    role: str
    is_authenticated: bool = True

    @property
    def is_teacher(self):
        return self.role == "TEACHER"

    @property
    def is_admin(self):
        return self.role == "ADMIN"


class JWTServiceAuthentication(BaseAuthentication):
    def authenticate(self, request):
        parts = get_authorization_header(request).split()
        if not parts or parts[0].lower() != b"bearer":
            return None
        if len(parts) != 2:
            raise AuthenticationFailed("En-tête Authorization invalide.")
        try:
            claims = jwt.decode(parts[1], settings.JWT_SECRET, algorithms=["HS256"])
        except jwt.PyJWTError as exc:
            raise AuthenticationFailed("Jeton invalide ou expiré.") from exc
        user = TokenUser(id=int(claims["sub"]), email=claims.get("email", ""), role=claims.get("role", "USER"))
        return user, claims

    def authenticate_header(self, request):
        return "Bearer"
