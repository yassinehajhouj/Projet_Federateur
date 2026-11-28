"""Stockage 100 % local (SQLite) des conversations et des vecteurs : aucun service externe à installer.

La recherche vectorielle est exacte (cosinus, force brute) : très suffisant à l'échelle d'un poste de dev.
"""
import json
import math
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from .config import settings


@contextmanager
def _conn(name: str):
    path = Path(settings.data_dir)
    path.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path / name, timeout=30)
    con.row_factory = sqlite3.Row
    try:
        yield con
        con.commit()
    finally:
        con.close()


# ======================= Conversations  =======================
class SqliteStore:
    def __init__(self):
        with _conn("ai_store.sqlite3") as c:
            c.executescript("""
                CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, user_id INT, course_id INT, title TEXT,
                    created_at TEXT, updated_at TEXT, messages TEXT);
                CREATE INDEX IF NOT EXISTS ix_conv ON conversations(user_id, course_id, updated_at);
                CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, latency_ms INT, payload TEXT, ts TEXT);
                CREATE TABLE IF NOT EXISTS cache (key TEXT PRIMARY KEY, value TEXT);
            """)

    @staticmethod
    def _row(r):
        return {"_id": r["id"], "user_id": r["user_id"], "course_id": r["course_id"], "title": r["title"],
                "created_at": r["created_at"], "updated_at": r["updated_at"],
                "messages": json.loads(r["messages"]) if "messages" in r.keys() else []}

    def get_conversation(self, user_id, conv_id):
        with _conn("ai_store.sqlite3") as c:  # filtre user_id : isolation par utilisateur
            r = c.execute("SELECT * FROM conversations WHERE id=? AND user_id=?", (conv_id, user_id)).fetchone()
        return self._row(r) if r else None

    def list_conversations(self, user_id, course_id):
        q, args = "SELECT id,user_id,course_id,title,created_at,updated_at FROM conversations WHERE user_id=?", [user_id]
        if course_id:
            q, args = q + " AND course_id=?", args + [course_id]
        with _conn("ai_store.sqlite3") as c:
            return [self._row(r) for r in c.execute(q + " ORDER BY updated_at DESC LIMIT 50", args)]

    def append(self, user_id, course_id, conv_id, user_msg, assistant_msg):
        now = datetime.now(timezone.utc).isoformat()
        new = [json.loads(json.dumps(m, default=str)) for m in (user_msg, assistant_msg)]
        existing = self.get_conversation(user_id, conv_id) if conv_id else None
        with _conn("ai_store.sqlite3") as c:
            if existing:
                c.execute("UPDATE conversations SET messages=?, updated_at=? WHERE id=? AND user_id=?",
                          (json.dumps(existing["messages"] + new), now, conv_id, user_id))
                return conv_id
            conv_id = uuid.uuid4().hex
            c.execute("INSERT INTO conversations VALUES (?,?,?,?,?,?,?)",
                      (conv_id, user_id, course_id, user_msg["content"][:60], now, now, json.dumps(new)))
        return conv_id

    def delete_conversation(self, user_id, conv_id) -> bool:
        with _conn("ai_store.sqlite3") as c:
            return c.execute("DELETE FROM conversations WHERE id=? AND user_id=?", (conv_id, user_id)).rowcount > 0

    def log_event(self, **event):
        with _conn("ai_store.sqlite3") as c:
            c.execute("INSERT INTO events (type, latency_ms, payload, ts) VALUES (?,?,?,?)",
                      (event.get("type"), event.get("latency_ms"), json.dumps(event, default=str), datetime.now(timezone.utc).isoformat()))

    def get_cache(self, key):
        with _conn("ai_store.sqlite3") as c:
            r = c.execute("SELECT value FROM cache WHERE key=?", (key,)).fetchone()
        return json.loads(r["value"]) if r else None

    def set_cache(self, key, value):
        with _conn("ai_store.sqlite3") as c:
            c.execute("INSERT OR REPLACE INTO cache VALUES (?,?)", (key, json.dumps(value)))

    def stats(self):
        with _conn("ai_store.sqlite3") as c:
            n = c.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
            ev = c.execute("SELECT type, COUNT(*) n, AVG(latency_ms) a FROM events GROUP BY type").fetchall()
        return {"conversations": n, "events": {e["type"]: {"count": e["n"], "avg_latency_ms": round(e["a"] or 0)} for e in ev}}


# ======================= Vecteurs  =======================
def _cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


class LocalVectorStore:
    """Une table filtrée par course_id."""

    def __init__(self, embedder=None):
        from .vectorstore import Embedder

        self.embedder = embedder or Embedder()
        with _conn("vectors.sqlite3") as c:
            c.executescript("""CREATE TABLE IF NOT EXISTS chunks (id TEXT PRIMARY KEY, course_id INT, document_id INT, chapter_id INT,
                filename TEXT, page INT, text TEXT, embedding TEXT);
                CREATE INDEX IF NOT EXISTS ix_chunks_course ON chunks(course_id, chapter_id);""")

    @staticmethod
    def _d(r):
        return {"id": r["id"], "text": r["text"], "course_id": r["course_id"], "document_id": r["document_id"],
                "chapter_id": r["chapter_id"], "filename": r["filename"], "page": r["page"]}

    def add_document(self, course_id, document_id, chapter_id, filename, chunks):
        if not chunks:
            return 0
        vecs = self.embedder.embed([c["text"] for c in chunks])
        with _conn("vectors.sqlite3") as c:
            c.execute("DELETE FROM chunks WHERE course_id=? AND document_id=?", (course_id, document_id))
            c.executemany("INSERT INTO chunks VALUES (?,?,?,?,?,?,?,?)", [
                (f"doc{document_id}-c{i}", course_id, document_id, chapter_id or 0, filename, ch["page"], ch["text"], json.dumps(v))
                for i, (ch, v) in enumerate(zip(chunks, vecs))])
        return len(chunks)

    def query(self, course_id, text, k=5, chapter_id=None):
        q = "SELECT * FROM chunks WHERE course_id=?" + (" AND chapter_id=?" if chapter_id else "")
        with _conn("vectors.sqlite3") as c:
            rows = c.execute(q, (course_id, chapter_id) if chapter_id else (course_id,)).fetchall()
        if not rows:
            return []
        qv = self.embedder.embed([text])[0]
        scored = sorted(((_cos(qv, json.loads(r["embedding"])), r) for r in rows), key=lambda x: x[0], reverse=True)[:k]
        return [{**self._d(r), "score": round(s, 4)} for s, r in scored]

    def chapter_chunks(self, course_id, chapter_id, limit=40):
        with _conn("vectors.sqlite3") as c:
            return [self._d(r) for r in c.execute("SELECT * FROM chunks WHERE course_id=? AND chapter_id=? LIMIT ?", (course_id, chapter_id, limit))]

    def course_sample(self, course_id, limit=30):
        with _conn("vectors.sqlite3") as c:
            return [self._d(r) for r in c.execute("SELECT * FROM chunks WHERE course_id=? LIMIT ?", (course_id, limit))]

    def count(self, course_id):
        with _conn("vectors.sqlite3") as c:
            return c.execute("SELECT COUNT(*) FROM chunks WHERE course_id=?", (course_id,)).fetchone()[0]

    def delete_course(self, course_id):
        with _conn("vectors.sqlite3") as c:
            c.execute("DELETE FROM chunks WHERE course_id=?", (course_id,))

    def delete_document(self, course_id, document_id):
        with _conn("vectors.sqlite3") as c:
            c.execute("DELETE FROM chunks WHERE course_id=? AND document_id=?", (course_id, document_id))
