import os
from datetime import datetime, timedelta, timezone

os.environ.update(JWT_SECRET="test-secret-test-secret-test-secret-00", INTERNAL_TOKEN="internal")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi import HTTPException  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import generation  # noqa: E402
from app.clients import get_learning, get_store  # noqa: E402
from app.config import collection_name  # noqa: E402
from app.llm import get_llm, parse_json  # noqa: E402
from app.main import app, get_vectors  # noqa: E402


def bearer(uid, role="USER"):
    now = datetime.now(timezone.utc)
    t = jwt.encode({"sub": str(uid), "email": "x@y.z", "role": role, "type": "access", "iat": now, "exp": now + timedelta(minutes=5)},
                   os.environ["JWT_SECRET"], algorithm="HS256")
    return {"Authorization": f"Bearer {t}"}


# ---------- unités ----------
def test_parse_json_tolerates_fences():
    assert parse_json('Voici :\n```json\n{"a": [1, 2]}\n```') == {"a": [1, 2]}
    with pytest.raises(ValueError):
        parse_json("pas de json")


def test_collection_per_course():
    assert collection_name(3) != collection_name(4)


def test_normalize_questions_filters_invalid():
    raw = {"questions": [
        {"type": "SINGLE", "text": "ok", "choices": ["a", "b"], "correct": [0], "concept": "x"},
        {"type": "SINGLE", "text": "deux bonnes", "choices": ["a", "b"], "correct": [0, 1]},     # invalide
        {"type": "SINGLE", "text": "hors bornes", "choices": ["a", "b"], "correct": [5]},          # invalide
        {"type": "MULTIPLE", "text": "multi", "choices": ["a", "b", "c"], "correct": [0, 2]},
        {"type": "SHORT", "text": "court", "correct": ["réponse"]},
        {"type": "SHORT", "text": "sans réponse", "correct": []},                                  # invalide
        {"type": "???", "text": "inconnu"},                                                         # invalide
        {"text": "pas de type"},                                                                    # invalide
    ]}
    qs = generation.normalize_questions(raw, 10)
    assert [q["type"] for q in qs] == ["SINGLE", "MULTIPLE", "SHORT"]


class ScriptedLLM:
    def __init__(self, outputs):
        self.outputs, self.calls = list(outputs), 0

    def complete(self, system, user, history=None):
        self.calls += 1
        return self.outputs.pop(0) if len(self.outputs) > 1 else self.outputs[0]


def good_quiz(n):
    import json
    return json.dumps({"questions": [{"type": "SINGLE", "text": f"Q{i}", "choices": ["a", "b"], "correct": [0], "explanation": "e", "concept": "c"} for i in range(n)]})


def test_generate_quiz_retries_then_succeeds():
    llm = ScriptedLLM(["n'importe quoi", good_quiz(10)])
    assert len(generation.generate_quiz(llm, "T", "x" * 300, "STANDARD", 10, [])) == 10 and llm.calls == 2


def test_generate_quiz_rejects_thin_material_and_garbage():
    with pytest.raises(HTTPException) as e:
        generation.generate_quiz(ScriptedLLM(["{}"]), "T", "trop court", "STANDARD", 10, [])
    assert e.value.status_code == 422
    with pytest.raises(HTTPException) as e:
        generation.generate_quiz(ScriptedLLM(["garbage"]), "T", "x" * 300, "STANDARD", 10, [])
    assert e.value.status_code == 502


def test_answer_without_documents_does_not_call_llm():
    llm = ScriptedLLM(["jamais"])
    assert "aucun document" in generation.answer(llm, "chat", "q", [], []).lower() and llm.calls == 0


# ---------- API ----------
class FakeVectors:
    def __init__(self):
        self.queried = []

    def query(self, course_id, text, k=5, chapter_id=None):
        self.queried.append(course_id)
        return [{"id": "c1", "text": f"extrait du cours {course_id}", "filename": "f.pdf", "page": 2, "document_id": 9}]

    def course_sample(self, course_id, limit=30):
        self.queried.append(course_id)
        return self.query(course_id, "")

    def count(self, course_id):
        return 1


class FakeStore:
    def __init__(self):
        self.convs = {}

    def get_conversation(self, user_id, conv_id):
        c = self.convs.get(conv_id)
        return c if c and c["user_id"] == user_id else None

    def append(self, user_id, course_id, conv_id, u, a):
        cid = conv_id or f"c{len(self.convs)+1}"
        self.convs.setdefault(cid, {"_id": cid, "user_id": user_id, "course_id": course_id, "title": u["content"][:20], "messages": []})["messages"] += [u, a]
        return cid

    def log_event(self, **e):
        pass

    def list_conversations(self, user_id, course_id):
        return [dict(c, updated_at="now") for c in self.convs.values() if c["user_id"] == user_id]


class FakeLearning:
    ENROLLED = {(5, 1)}

    def access(self, user_id, course_id):
        if course_id not in (1, 2):
            return {"exists": False, "allowed": False}
        return {"exists": True, "allowed": (user_id, course_id) in self.ENROLLED, "owner": False}


@pytest.fixture()
def client():
    vectors, store = FakeVectors(), FakeStore()
    app.dependency_overrides[get_vectors] = lambda: vectors
    app.dependency_overrides[get_store] = lambda: store
    app.dependency_overrides[get_learning] = lambda: FakeLearning()
    app.dependency_overrides[get_llm] = lambda: ScriptedLLM(["Voici la réponse."])
    yield TestClient(app), vectors, store
    app.dependency_overrides.clear()


def test_chat_requires_auth_and_enrollment(client):
    c, vectors, _ = client
    body = {"course_id": 1, "message": "Qu'est-ce que chmod ?"}
    assert c.post("/api/ai/chat", json=body).status_code == 401
    assert c.post("/api/ai/chat", json=body, headers=bearer(6)).status_code == 403   # non inscrit
    assert c.post("/api/ai/chat", json={**body, "course_id": 99}, headers=bearer(5)).status_code == 404
    assert vectors.queried == []                                                      # aucun RAG sans droits
    r = c.post("/api/ai/chat", json=body, headers=bearer(5))
    assert r.status_code == 200 and r.json()["sources"][0]["filename"] == "f.pdf"
    assert vectors.queried == [1]                                                     # uniquement la collection du cours 1


def test_chat_cannot_reuse_conversation_of_another_course_or_user(client):
    c, _, _ = client
    cid = c.post("/api/ai/chat", json={"course_id": 1, "message": "salut"}, headers=bearer(5)).json()["conversation_id"]
    FakeLearning.ENROLLED.add((5, 2))
    try:
        assert c.post("/api/ai/chat", json={"course_id": 2, "message": "x", "conversation_id": cid}, headers=bearer(5)).status_code == 404
    finally:
        FakeLearning.ENROLLED.discard((5, 2))
    assert c.post("/api/ai/chat", json={"course_id": 1, "message": "x", "conversation_id": cid}, headers=bearer(6)).status_code in (403, 404)


def test_internal_endpoints_need_token(client):
    c, _, _ = client
    assert c.post("/api/ai/internal/generate/quiz", json={"chapter_id": 1}).status_code == 403
    assert c.post("/api/ai/internal/generate/quiz", json={"chapter_id": 1}, headers=bearer(1, "ADMIN")).status_code == 403
    assert c.delete("/api/ai/internal/courses/1").status_code == 403


def test_chat_validation(client):
    c, _, _ = client
    assert c.post("/api/ai/chat", json={"course_id": 1, "message": "", "action": "chat"}, headers=bearer(5)).status_code == 400
    assert c.post("/api/ai/chat", json={"course_id": 1, "message": "x", "action": "hack"}, headers=bearer(5)).status_code == 400
