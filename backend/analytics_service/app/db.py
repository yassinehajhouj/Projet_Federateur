"""Accès en LECTURE SEULE aux bases des autres services (auth, learning, quiz)."""
from functools import lru_cache

from sqlalchemy import create_engine, text
from sqlalchemy.pool import StaticPool

from .config import settings


def engine(db: str):
    # En test (override), toutes les « bases » partagent un seul moteur sqlite.
    return _engine("override" if settings.db_url_override else db)


@lru_cache
def _engine(db: str):
    url = settings.url_for(db)
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False}, poolclass=StaticPool)
    return create_engine(url, pool_pre_ping=True)


def rows(db: str, sql: str, **params) -> list[dict]:
    with engine(db).connect() as conn:
        return [dict(r._mapping) for r in conn.execute(text(sql), params)]


AUTH, LEARNING, QUIZ = "learntea_auth", "learntea_learning", "learntea_quiz"
