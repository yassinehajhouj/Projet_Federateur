import os
from datetime import datetime, timedelta, timezone

os.environ.update(JWT_SECRET="test-secret-test-secret-test-secret-00", DB_URL_OVERRIDE="sqlite://")

import jwt  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.db import engine  # noqa: E402
from app.engine import recommend  # noqa: E402
from app.main import app  # noqa: E402

NOW = datetime.now(timezone.utc)


def bearer(uid, role="USER"):
    t = jwt.encode({"sub": str(uid), "email": "x@y.z", "role": role, "type": "access", "iat": NOW, "exp": NOW + timedelta(minutes=5)},
                   os.environ["JWT_SECRET"], algorithm="HS256")
    return {"Authorization": f"Bearer {t}"}


def C(i, domain, level, title="Cours", desc="", kw=""):
    return {"id": i, "title": f"{title} {i}", "description": desc, "domain": domain, "level": level, "keywords": kw}


COURSES = [
    C(1, "NETWORK", "BEGINNER", "Linux débutant", "commandes linux shell", "linux shell"),
    C(2, "NETWORK", "INTERMEDIATE", "Linux intermédiaire", "administration linux", "linux"),
    C(3, "NETWORK", "ADVANCED", "Réseaux avancés", "routage bgp", "bgp"),
    C(4, "DATA", "BEGINNER", "Python pour la data", "pandas python", "python data"),
    C(5, "SECURITY", "INTERMEDIATE", "Pentest", "tests d'intrusion", "pentest"),
]


def ids(recs):
    return [r["course"]["id"] for r in recs]


def test_profile_drives_domain_and_level():
    recs = recommend({"DATA": "BEGINNER", "NETWORK": "ADVANCED"}, COURSES, {}, {}, [])
    assert ids(recs)[:2] == [3, 4] or set(ids(recs)[:2]) == {3, 4}   # niveaux choisis par domaine respectés
    assert ids(recs)[-1] == 5                                          # domaine non choisi en dernier


def test_excludes_enrolled_courses():
    assert 1 not in ids(recommend({"NETWORK": "BEGINNER"}, COURSES, {1: False}, {}, []))


def test_weak_results_recommend_revision_not_harder_courses():
    recs = recommend({"NETWORK": "INTERMEDIATE"}, COURSES, {2: False}, {"NETWORK": 3.0}, [])
    top = recs[0]
    assert top["course"]["id"] == 1 and top["kind"] == "rule" and "révision" in top["reason"].lower()
    assert ids(recs).index(3) > ids(recs).index(1)                      # cours avancé rétrogradé


def test_excellent_results_recommend_higher_level():
    recs = recommend({"NETWORK": "BEGINNER"}, COURSES, {1: True}, {"NETWORK": 9.0}, [])
    assert recs[0]["course"]["id"] in (2, 3) and recs[0]["kind"] == "rule" and "supérieur" in recs[0]["reason"]


def test_collaborative_only_with_enough_data():
    enrollments = [{"user_id": u, "course_id": c} for u in range(1, 8) for c in (1, 4)] + [{"user_id": 20, "course_id": 5}]
    few = recommend({}, COURSES, {1: False}, {}, enrollments, collab_min=50)
    many = recommend({}, COURSES, {1: False}, {}, enrollments, collab_min=5)
    assert all(r["kind"] != "collaborative" for r in few)
    assert next(r for r in many if r["course"]["id"] == 4)["kind"] == "collaborative"
    score = lambda recs: next(r["score"] for r in recs if r["course"]["id"] == 4)  # noqa: E731
    assert score(many) > score(few)                                     # le collaboratif augmente le score des co-inscrits


def test_empty_catalog():
    assert recommend({"DATA": "BEGINNER"}, [], {}, {}, []) == []


SCHEMA = """
CREATE TABLE accounts_learnerdomainlevel (id INTEGER PRIMARY KEY, user_id INT, domain TEXT, level TEXT);
CREATE TABLE courses_course (id INTEGER PRIMARY KEY, title TEXT, description TEXT, domain TEXT, level TEXT, keywords TEXT, teacher_name TEXT, duration_minutes INT, image TEXT, status TEXT);
CREATE TABLE courses_chapter (id INTEGER PRIMARY KEY, course_id INT);
CREATE TABLE courses_enrollment (id INTEGER PRIMARY KEY, user_id INT, course_id INT, completed_at TEXT);
CREATE TABLE quizzes (id INTEGER PRIMARY KEY, course_id INT);
CREATE TABLE attempts (id INTEGER PRIMARY KEY, quiz_id INT, user_id INT, score INT);
"""


@pytest.fixture(scope="module")
def client():
    with engine("x").begin() as c:
        for s in filter(str.strip, SCHEMA.split(";")):
            c.execute(text(s))
        for s in [
            "INSERT INTO accounts_learnerdomainlevel VALUES (1,5,'NETWORK','INTERMEDIATE'),(2,5,'DATA','BEGINNER')",
            """INSERT INTO courses_course VALUES
               (1,'Linux débutant','commandes','NETWORK','BEGINNER','["linux","shell"]','P',60,'course_images/a.png','PUBLISHED'),
               (2,'Linux intermédiaire','admin','NETWORK','INTERMEDIATE','["linux"]','P',60,NULL,'PUBLISHED'),
               (3,'Brouillon','x','DATA','BEGINNER','[]','P',60,NULL,'DRAFT'),
               (4,'Vide','x','DATA','BEGINNER','[]','P',60,NULL,'PUBLISHED'),
               (5,'Python data','pandas','DATA','BEGINNER','["python"]','P',60,NULL,'PUBLISHED')""",
            "INSERT INTO courses_chapter VALUES (1,1),(2,2),(3,3),(4,5)",
            "INSERT INTO courses_enrollment VALUES (1,5,2,NULL)",
            "INSERT INTO quizzes VALUES (1,2)",
            "INSERT INTO attempts VALUES (1,1,5,2),(2,1,5,4)",
        ]:
            c.execute(text(s))
    return TestClient(app)


def test_api_end_to_end(client):
    assert client.get("/api/reco/me").status_code == 401
    assert client.get("/api/reco/me", headers=bearer(1, "TEACHER")).status_code == 403
    recs = client.get("/api/reco/me", headers=bearer(5)).json()
    got = ids(recs)
    assert 2 not in got                         # déjà inscrit
    assert 3 not in got and 4 not in got        # brouillon et cours sans chapitre exclus
    assert recs[0]["course"]["id"] == 1 and recs[0]["kind"] == "rule"       # résultats faibles (moy. 3) => révision en Réseaux
    assert recs[0]["course"]["image_url"] == "/media/course_images/a.png" and recs[0]["course"]["keywords"] == "linux shell"
    assert client.get("/api/reco/me", headers=bearer(99)).json() != []       # utilisateur sans profil : catalogue quand même
    assert client.get("/api/reco/admin/stats", headers=bearer(1, "ADMIN")).json()["users_with_profile"] == 1
