import logging

import httpx
from fastapi import HTTPException

from .config import settings

log = logging.getLogger("quiz")
HEADERS = lambda: {"X-Internal-Token": settings.internal_token}  # noqa: E731


class Learning:
    def chapter_access(self, user_id: int, chapter_id: int) -> dict:
        try:
            r = httpx.get(f"{settings.learning_url}/api/learning/internal/chapters/{chapter_id}/access/",
                          params={"user_id": user_id}, headers=HEADERS(), timeout=15)
        except httpx.HTTPError:
            raise HTTPException(502, "Service pédagogique indisponible.")
        if r.status_code == 404:
            raise HTTPException(404, "Chapitre introuvable.")
        r.raise_for_status()
        return r.json()

    def report(self, payload: dict) -> dict | None:
        try:
            r = httpx.post(f"{settings.learning_url}/api/learning/internal/progress/", json=payload, headers=HEADERS(), timeout=15)
            r.raise_for_status()
            return r.json()
        except httpx.HTTPError:
            log.exception("Notification de progression impossible")
            return None


class AI:
    def generate_quiz(self, chapter_id: int, kind: str, weak_concepts: list[str]) -> dict:
        return self._post("generate/quiz", {"chapter_id": chapter_id, "kind": kind, "num_questions": 10, "weak_concepts": weak_concepts})

    def remediation(self, chapter_id: int, band: str, wrong: list[dict]) -> dict:
        return self._post("generate/remediation", {"chapter_id": chapter_id, "band": band, "wrong": wrong})

    def _post(self, path, body):
        try:
            r = httpx.post(f"{settings.ai_url}/api/ai/internal/{path}", json=body, headers=HEADERS(), timeout=300)
        except httpx.HTTPError:
            raise HTTPException(502, "Service IA indisponible.")
        if r.status_code >= 400:
            detail = r.json().get("detail") if r.headers.get("content-type", "").startswith("application/json") else None
            raise HTTPException(r.status_code if r.status_code in (404, 422, 503) else 502, detail or "Erreur du service IA.")
        return r.json()


def get_learning() -> Learning:
    return Learning()


def get_ai() -> AI:
    return AI()
