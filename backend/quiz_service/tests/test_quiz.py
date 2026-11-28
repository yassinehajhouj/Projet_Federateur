import os
from datetime import datetime, timedelta, timezone

os.environ.update(DATABASE_URL_OVERRIDE="sqlite://", JWT_SECRET="test-secret-test-secret-test-secret-00", INTERNAL_TOKEN="internal")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app import db as dbmod  # noqa: E402
from app.clients import get_ai, get_learning  # noqa: E402
from app.main import app  # noqa: E402
from app.scoring import band_of, is_correct, score_out_of_10  # noqa: E402

SECRET = os.environ["JWT_SECRET"]


def bearer(uid, role="USER"):
    now = datetime.now(timezone.utc)
    t = jwt.encode({"sub": str(uid), "email": "x@y.z", "role": role, "type": "access", "iat": now, "exp": now + timedelta(minutes=5)}, SECRET, algorithm="HS256")
    return {"Authorization": f"Bearer {t}"}


QUESTIONS = (
    [{"type": "SINGLE", "text": f"Q{i}", "choices": ["a", "b", "c"], "correct": [1], "explanation": "parce que", "concept": "cA"} for i in range(5)]
    + [{"type": "MULTIPLE", "text": f"M{i}", "choices": ["a", "b", "c", "d"], "correct": [0, 2], "explanation": "", "concept": "cB"} for i in range(3)]
    + [{"type": "SHORT", "text": f"S{i}", "choices": [], "correct": ["chmod"], "explanation": "", "concept": "cC"} for i in range(2)]
)


class FakeAI:
    def generate_quiz(self, chapter_id, kind, weak):
        return {"course_id": 1, "questions": QUESTIONS}

    def remediation(self, chapter_id, band, wrong):
        return {"summary": f"{band}:{len(wrong)}", "exercises": []}


class FakeLearning:
    def __init__(self):
        self.reports, self.status, self.allowed = [], "READ", True

    def chapter_access(self, user_id, chapter_id):
        return {"allowed": self.allowed, "status": self.status, "course_id": 1}

    def report(self, payload):
        self.reports.append(payload)
        return {"chapter_status": "VALIDATED", "advanced_passed": False, "next_unlocked": False, "course_completed": False, "certificate_code": None}


@pytest.fixture()
def env():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.models import Base

    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, expire_on_commit=False)

    def get_db():
        s = Session()
        try:
            yield s
        finally:
            s.close()

    learning = FakeLearning()
    app.dependency_overrides[dbmod.get_db] = get_db
    from app.main import get_db as main_get_db
    app.dependency_overrides[main_get_db] = get_db
    app.dependency_overrides[get_ai] = lambda: FakeAI()
    app.dependency_overrides[get_learning] = lambda: learning
    yield TestClient(app), learning
    app.dependency_overrides.clear()


def answer_all(client, quiz, right_ratio):
    """Répond correctement à `right_ratio` questions (selon QUESTIONS)."""
    out = []
    for i, q in enumerate(quiz["questions"]):
        good = i < right_ratio
        if q["type"] == "SINGLE":
            resp = [1] if good else [0]
        elif q["type"] == "MULTIPLE":
            resp = [0, 2] if good else [0]
        else:
            resp = ["chmod"] if good else ["rm"]
        out.append({"question_id": q["id"], "response": resp})
    return out


# ---------- unités ----------
def test_bands():
    assert [band_of(s) for s in (0, 3, 4, 6, 7, 10)] == ["WEAK", "WEAK", "AVERAGE", "AVERAGE", "EXCELLENT", "EXCELLENT"]


def test_scoring_rules():
    assert is_correct("SINGLE", [1], [1]) and not is_correct("SINGLE", [1], [2])
    assert is_correct("MULTIPLE", [0, 2], [2, 0]) and not is_correct("MULTIPLE", [0, 2], [0])
    assert is_correct("SHORT", ["Chmod"], ["  la commande CHMOD. "]) and not is_correct("SHORT", ["chmod"], ["chown"])
    assert is_correct("SHORT", ["système d'exploitation"], ["Systeme d exploitation"])
    assert not is_correct("SHORT", ["chmod"], [])
    assert score_out_of_10(7, 10) == 7 and score_out_of_10(3, 5) == 6


# ---------- API ----------
def test_requires_auth_and_role(env):
    client, _ = env
    assert client.post("/api/quiz/generate", json={"chapter_id": 1}).status_code == 401
    assert client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(1, "TEACHER")).status_code == 403


def test_generate_hides_answers_and_blocks_unread(env):
    client, learning = env
    learning.allowed = False
    assert client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(5)).status_code == 403
    learning.allowed = True
    quiz = client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(5)).json()
    assert len(quiz["questions"]) == 10
    assert all("correct" not in q and "explanation" not in q for q in quiz["questions"])
    # quiz avancé interdit tant que le chapitre n'est pas VALIDATED
    assert client.post("/api/quiz/generate", json={"chapter_id": 1, "kind": "ADVANCED"}, headers=bearer(5)).status_code == 403
    learning.status = "VALIDATED"
    assert client.post("/api/quiz/generate", json={"chapter_id": 1, "kind": "ADVANCED"}, headers=bearer(5)).status_code == 200


@pytest.mark.parametrize("right,band", [(10, "EXCELLENT"), (7, "EXCELLENT"), (5, "AVERAGE"), (2, "WEAK"), (0, "WEAK")])
def test_submit_bands_and_progress_notification(env, right, band):
    client, learning = env
    quiz = client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(5)).json()
    r = client.post(f"/api/quiz/{quiz['quiz_id']}/submit", json={"answers": answer_all(client, quiz, right), "duration_seconds": 42}, headers=bearer(5))
    assert r.status_code == 200, r.text
    body = r.json()
    assert (body["score"], body["band"]) == (right, band)
    assert body["passed"] == (right >= 7)
    assert learning.reports[-1]["score"] == right and learning.reports[-1]["kind"] == "STANDARD"
    assert all("explanation" in x and "correct" in x for x in body["results"])  # corrections révélées APRÈS soumission


def test_cannot_resubmit_or_use_someone_elses_quiz(env):
    client, _ = env
    quiz = client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(5)).json()
    payload = {"answers": answer_all(client, quiz, 10), "duration_seconds": 1}
    assert client.post(f"/api/quiz/{quiz['quiz_id']}/submit", json=payload, headers=bearer(6)).status_code == 404
    assert client.post(f"/api/quiz/{quiz['quiz_id']}/submit", json=payload, headers=bearer(5)).status_code == 200
    assert client.post(f"/api/quiz/{quiz['quiz_id']}/submit", json=payload, headers=bearer(5)).status_code == 409


def test_unanswered_counts_wrong_and_remediation_and_history(env):
    client, _ = env
    quiz = client.post("/api/quiz/generate", json={"chapter_id": 1}, headers=bearer(5)).json()
    r = client.post(f"/api/quiz/{quiz['quiz_id']}/submit", json={"answers": []}, headers=bearer(5)).json()
    assert r["score"] == 0 and r["band"] == "WEAK"
    rem = client.post(f"/api/quiz/attempts/{r['attempt_id']}/remediation", headers=bearer(5))
    assert rem.json()["summary"] == "WEAK:10"
    assert client.post(f"/api/quiz/attempts/{r['attempt_id']}/remediation", headers=bearer(6)).status_code == 404
    assert len(client.get("/api/quiz/history?chapter_id=1", headers=bearer(5)).json()) == 1
    assert client.get("/api/quiz/history", headers=bearer(6)).json() == []
    assert client.get("/api/quiz/admin/stats", headers=bearer(5)).status_code == 403
    stats = client.get("/api/quiz/admin/stats", headers=bearer(1, "ADMIN")).json()
    assert stats["attempts"] == 1 and stats["by_band"]["WEAK"] == 1
