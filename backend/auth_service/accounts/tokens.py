"""Émission / validation des JWT (HS256). `sub` est une chaîne, comme l'exige PyJWT."""
from datetime import datetime, timedelta, timezone

import jwt
from django.conf import settings


def _encode(user, token_type, ttl):
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.pk),
        "email": user.email,
        "role": user.role,
        "type": token_type,
        "iat": now,
        "exp": now + ttl,
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def issue_tokens(user):
    return {
        "access": _encode(user, "access", timedelta(minutes=settings.ACCESS_TTL_MINUTES)),
        "refresh": _encode(user, "refresh", timedelta(days=settings.REFRESH_TTL_DAYS)),
    }


def decode(token, expected_type):
    claims = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])
    if claims.get("type") != expected_type:
        raise jwt.InvalidTokenError("Type de jeton invalide.")
    return claims
