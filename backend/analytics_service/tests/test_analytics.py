import os
from datetime import datetime, timedelta, timezone

os.environ.update(JWT_SECRET="test-secret-test-secret-test-secret-00", DB_URL_OVERRIDE="sqlite://")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.db import engine  # noqa: E402
from app.main import app  # noqa: E402

NOW = datetime.now(timezone.utc)
ts = lambda d=0: (NOW - timedelta(days=d)).strftime("%Y-%m-%d %H:%M:%S")  # noqa: E731


def bearer(uid, role="USER"):
    t = jwt.encode({"sub": str(uid), "email": "x@y.z", "role": role, "type": "access", "iat": NOW, "exp": NOW + timedelta(minutes=5)},
                   os.environ["JWT_SECRET"], algorithm="HS256")
    return {"Authorization": f"Bearer {t}"}


SCHEMA = """
CREATE TABLE accounts_user (id INTEGER PRIMARY KEY, first_name TEXT, last_name TEXT, email TEXT);
CREATE TABLE courses_course (id INTEGER PRIMARY KEY, teacher_id INT, title TEXT, status TEXT, domain TEXT);
CREATE TABLE courses_chapter (id INTEGER PRIMARY KEY, course_id INT, "order" INT, title TEXT);
CREATE TABLE courses_enrollment (id INTEGER PRIMARY KEY, user_id INT, course_id INT, enrolled_at TEXT, last_activity_at TEXT, completed_at TEXT);
CREATE TABLE courses_chapterprogress (id INTEGER PRIMARY KEY, enrollment_id INT, chapter_id INT, status TEXT, attempts INT, advanced_passed BOOL, first_viewed_at TEXT);
CREATE TABLE courses_courseview (id INTEGER PRIMARY KEY, user_id INT, course_id INT);
CREATE TABLE quizzes (id INTEGER PRIMARY KEY, chapter_id INT, course_id INT, user_id INT, kind TEXT);
CREATE TABLE attempts (id INTEGER PRIMARY KEY, quiz_id INT, user_id INT, score INT, band TEXT, submitted_at TEXT, duration_seconds INT);
CREATE TABLE concept_mastery (id INTEGER PRIMARY KEY, user_id INT, course_id INT, concept TEXT, mastered_count INT, failed_count INT);
"""


@pytest.fixture(scope="module")
def client():
    with engine("x").begin() as c:
        for stmt in filter(str.strip, SCHEMA.split(";")):
            c.execute(text(stmt))
        data = [
            "INSERT INTO accounts_user VALUES (5,'Ada','Lovelace','ada@x.com'),(6,'Bob','Dylan','bob@x.com')",
            # cours 1 : enseignant 10 ; cours 2 : enseignant 11
            f"INSERT INTO courses_course VALUES (1,10,'Linux','PUBLISHED','NETWORK'),(2,11,'Python','PUBLISHED','DEV'),(3,10,'Brouillon','DRAFT','DATA')",
            "INSERT INTO courses_chapter VALUES (1,1,1,'Intro'),(2,1,2,'Commandes'),(3,2,1,'Syntaxe')",
            f"INSERT INTO courses_enrollment VALUES (1,5,1,'{ts(2)}','{ts(1)}',NULL),(2,6,1,'{ts(40)}','{ts(5)}','{ts(3)}'),(3,5,2,'{ts(1)}','{ts(1)}',NULL)",
            f"INSERT INTO courses_chapterprogress VALUES (1,1,1,'VALIDATED',2,1,'{ts(2)}'),(2,1,2,'UNLOCKED',0,0,NULL),(3,2,1,'VALIDATED',1,1,'{ts(9)}'),(4,2,2,'VALIDATED',1,1,'{ts(8)}')",
            "INSERT INTO courses_courseview VALUES (1,5,1),(2,6,1),(3,7,1),(4,5,2)",
            "INSERT INTO quizzes VALUES (1,1,1,5,'STANDARD'),(2,1,1,5,'STANDARD'),(3,2,1,6,'STANDARD'),(4,3,2,5,'STANDARD')",
            f"INSERT INTO attempts VALUES (1,1,5,3,'WEAK','{ts(2)}',60),(2,2,5,8,'EXCELLENT','{ts(1)}',90),(3,3,6,9,'EXCELLENT','{ts(3)}',50),(4,4,5,2,'WEAK','{ts(0)}',30)",
            "INSERT INTO concept_mastery VALUES (1,5,1,'permissions',0,2),(2,5,1,'pipes',3,0),(3,5,2,'boucles',0,1)",
        ]
        for s in data:
            c.execute(text(s))
    return TestClient(app)


def test_auth_required(client):
    assert client.get("/api/analytics/me").status_code == 401
    assert client.get("/api/analytics/teacher/overview", headers=bearer(5)).status_code == 403
    assert client.get("/api/analytics/admin/overview", headers=bearer(10, "TEACHER")).status_code == 403


def test_learner_analytics(client):
    d = client.get("/api/analytics/me", headers=bearer(5)).json()
    assert d["kpis"]["quizzes_taken"] == 3 and d["kpis"]["avg_score"] == 4.33
    assert d["kpis"]["streak_days"] == 3                       # aujourd'hui, hier, avant-hier
    assert [c["concept"] for c in d["concepts"]["difficult"]] == ["permissions", "boucles"]
    assert [c["concept"] for c in d["concepts"]["mastered"]] == ["pipes"]
    assert len(d["scores_over_time"]) == 3
    other = client.get("/api/analytics/me", headers=bearer(99)).json()   # aucune donnée d'un autre utilisateur
    assert other["kpis"]["quizzes_taken"] == 0


def test_teacher_overview_scoped_to_own_courses(client):
    d = client.get("/api/analytics/teacher/overview", headers=bearer(10, "TEACHER")).json()
    assert d["kpis"]["published_courses"] == 1 and d["kpis"]["draft_courses"] == 1
    assert d["kpis"]["enrolled"] == 2                                     # cours 2 (autre enseignant) exclu
    assert d["kpis"]["pass_rate"] == 67                                   # 2 réussites sur 3 tentatives du cours 1
    assert d["kpis"]["struggling"] == 0 or d["kpis"]["struggling"] == 1
    assert {c["id"] for c in d["courses"]} == {1, 3}
    assert d["kpis"]["new_this_month"] == 1


def test_teacher_course_details_and_isolation(client):
    assert client.get("/api/analytics/teacher/courses/2", headers=bearer(10, "TEACHER")).status_code == 404
    d = client.get("/api/analytics/teacher/courses/1", headers=bearer(10, "TEACHER")).json()
    k = d["kpis"]
    assert (k["views"], k["enrolled"], k["started"], k["completed"], k["completion_rate"]) == (3, 2, 2, 1, 50)
    assert k["avg_quiz"] == 6.67
    assert [c["pass_rate"] for c in d["chapters"]] == [50, 100]
    ada = next(l for l in d["learners"] if l["user_id"] == 5)
    assert ada["name"] == "Ada Lovelace" and ada["progress"] == 50 and ada["chapters_done"] == 1
    assert ada["difficulties"] == ["permissions"] and ada["attempts"] == 2
    assert client.get("/api/analytics/teacher/courses/2", headers=bearer(1, "ADMIN")).status_code == 200


def test_admin_overview(client):
    d = client.get("/api/analytics/admin/overview", headers=bearer(1, "ADMIN")).json()
    assert d["quizzes_done"] == 4 and len(d["activity"]) == 30
    assert sum(x["quizzes"] for x in d["activity"]) == 4
    assert {x["domain"]: x["enrollments"] for x in d["by_domain"]} == {"NETWORK": 2, "DEV": 1}
    assert d["top_courses"][0]["title"] == "Linux"
