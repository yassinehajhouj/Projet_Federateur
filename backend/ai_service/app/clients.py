"""Clients vers les autres services et accès au stockage local des conversations."""
import time
from functools import lru_cache

import httpx
from fastapi import HTTPException

from .config import settings


class LearningClient:
    def _get(self, path, **params):
        try:
            r = httpx.get(f"{settings.learning_url}/api/learning/internal/{path}", params=params,
                          headers={"X-Internal-Token": settings.internal_token}, timeout=15)
        except httpx.HTTPError:
            raise HTTPException(502, "Service pédagogique indisponible.")
        if r.status_code == 404:
            raise HTTPException(404, "Ressource introuvable.")
        r.raise_for_status()
        return r.json()

    def access(self, user_id: int, course_id: int) -> dict:
        return self._get("access/", user_id=user_id, course_id=course_id)

    def chapter(self, chapter_id: int) -> dict:
        return self._get(f"chapters/{chapter_id}/")


def get_learning() -> LearningClient:
    return LearningClient()


def ensure_course_access(learning: LearningClient, user, course_id: int) -> dict:
    """Apprenant inscrit, enseignant propriétaire ou admin uniquement."""
    info = learning.access(user.id, course_id)
    if not info.get("exists"):
        raise HTTPException(404, "Cours introuvable.")
    if user.role == "ADMIN" or info.get("owner") or info.get("allowed"):
        return info
    raise HTTPException(403, "Inscrivez-vous au cours pour utiliser son assistant.")


@lru_cache
def get_store():
    from .local_backends import SqliteStore

    return SqliteStore()


class Timer:
    def __enter__(self):
        self.t = time.perf_counter()
        return self

    def __exit__(self, *a):
        self.ms = int((time.perf_counter() - self.t) * 1000)
