import jwt
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed

from .models import User
from .tokens import decode


class JWTAuthentication(BaseAuthentication):
    def authenticate(self, request):
        parts = get_authorization_header(request).split()
        if not parts or parts[0].lower() != b"bearer":
            return None
        if len(parts) != 2:
            raise AuthenticationFailed("En-tête Authorization invalide.")
        try:
            claims = decode(parts[1].decode(), "access")
        except jwt.PyJWTError as exc:
            raise AuthenticationFailed("Jeton invalide ou expiré.") from exc
        try:
            user = User.objects.get(pk=int(claims["sub"]), is_active=True)
        except User.DoesNotExist as exc:
            raise AuthenticationFailed("Compte introuvable ou désactivé.") from exc
        return user, claims

    def authenticate_header(self, request):
        return "Bearer"
