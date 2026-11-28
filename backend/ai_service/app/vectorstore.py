"""Embeddings cloud (API compatible OpenAI) et accès à la base vectorielle locale (SQLite)."""
from functools import lru_cache

import httpx
from fastapi import HTTPException

from .config import settings


class Embedder:
    BATCH = 64

    def embed(self, texts: list[str]) -> list[list[float]]:
        base = (settings.embedding_base_url or settings.llm_base_url).rstrip("/")
        key = settings.embedding_api_key or settings.llm_api_key
        out: list[list[float]] = []
        for i in range(0, len(texts), self.BATCH):
            try:
                r = httpx.post(f"{base}/embeddings", headers={"Authorization": f"Bearer {key}"}, timeout=120,
                               json={"model": settings.embedding_model, "input": texts[i : i + self.BATCH]})
                r.raise_for_status()
            except httpx.HTTPError as exc:
                raise HTTPException(503, f"Service d'embeddings indisponible ({exc.__class__.__name__}).") from exc
            out += [d["embedding"] for d in sorted(r.json()["data"], key=lambda d: d["index"])]
        return out


@lru_cache
def get_vectors():
    from .local_backends import LocalVectorStore

    return LocalVectorStore()
