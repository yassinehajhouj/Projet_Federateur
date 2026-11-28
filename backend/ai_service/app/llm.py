"""Accès à un LLM cloud (API compatible OpenAI ou Anthropic, selon LLM_PROVIDER)."""
import json
import re
import httpx
from fastapi import HTTPException

from .config import settings


class LLM:
    """Façade minimale (appel HTTP direct à un modèle cloud), remplaçable dans les tests."""

    def _call(self, system: str, messages: list[dict]) -> str:
        if settings.llm_provider == "anthropic":
            r = httpx.post("https://api.anthropic.com/v1/messages", timeout=180,
                           headers={"x-api-key": settings.anthropic_api_key or settings.llm_api_key,
                                    "anthropic-version": "2023-06-01"},
                           json={"model": settings.llm_model, "max_tokens": 4096, "temperature": 0.3,
                                 "system": system, "messages": messages})
            r.raise_for_status()
            return "".join(b.get("text", "") for b in r.json()["content"])
        r = httpx.post(f"{settings.llm_base_url.rstrip('/')}/chat/completions", timeout=180,
                       headers={"Authorization": f"Bearer {settings.llm_api_key}"},
                       json={"model": settings.llm_model, "temperature": 0.3,
                             "messages": [{"role": "system", "content": system}, *messages]})
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"] or ""

    def complete(self, system: str, user: str, history: list[tuple[str, str]] | None = None) -> str:
        role = {"human": "user", "user": "user", "ai": "assistant", "assistant": "assistant"}
        messages = [{"role": role.get(r, "user"), "content": c} for r, c in (history or [])]
        messages.append({"role": "user", "content": user})
        try:
            text = self._call(system, messages)
        except Exception as exc:
            raise HTTPException(503, f"Le modèle de langage est indisponible : {exc.__class__.__name__}") from exc
        # Certains modèles « raisonneurs » émettent un bloc <think>…</think> : on ne garde que la réponse.
        return re.sub(r"<think>.*?</think>", "", text, flags=re.S).strip()


def get_llm() -> LLM:
    return LLM()


def parse_json(text: str):
    """Extrait le premier objet/tableau JSON d'une réponse (tolère les blocs ```json)."""
    text = re.sub(r"```(?:json)?", "", text)
    starts = [i for i in (text.find("{"), text.find("[")) if i != -1]
    if not starts:
        raise ValueError("aucun JSON")
    start = min(starts)
    end = max(text.rfind("}"), text.rfind("]"))
    return json.loads(text[start : end + 1])
