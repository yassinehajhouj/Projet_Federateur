"""Validation locale des JWT émis par le service auth + jeton interne service-à-service."""
import hmac
from dataclasses import dataclass

import jwt
from fastapi import Depends, Header, HTTPException, status

from .config import settings


@dataclass
class CurrentUser:
    id: int
    email: str
    role: str


def current_user(authorization: str | None = Header(default=None)) -> CurrentUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentification requise.")
    try:
        claims = jwt.decode(authorization.split(" ", 1)[1], settings.jwt_secret, algorithms=["HS256"])
        if claims.get("type") != "access":
            raise jwt.InvalidTokenError("type")
        return CurrentUser(id=int(claims["sub"]), email=claims.get("email", ""), role=claims.get("role", "USER"))
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Jeton invalide ou expiré.")


def require_roles(*roles: str):
    def dep(user: CurrentUser = Depends(current_user)) -> CurrentUser:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès refusé.")
        return user

    return dep


def require_internal(x_internal_token: str | None = Header(default=None)) -> None:
    if not settings.internal_token or not hmac.compare_digest(x_internal_token or "", settings.internal_token):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Appel interne non autorisé.")
