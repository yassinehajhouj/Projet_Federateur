import json
from collections import defaultdict

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .db import AUTH, LEARNING, QUIZ, rows
from .engine import DOMAIN_LABEL, recommend
from .security import CurrentUser, require_roles

app = FastAPI(title="LearnTEA recommender", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health():
    return {"service": "reco", "status": "ok"}


def published_courses() -> list[dict]:
    cs = rows(LEARNING, """SELECT c.id, c.title, c.description, c.domain, c.level, c.keywords, c.teacher_name, c.duration_minutes, c.image,
                                  (SELECT COUNT(*) FROM courses_chapter ch WHERE ch.course_id = c.id) AS chapters_count
                           FROM courses_course c WHERE c.status = 'PUBLISHED'""")
    for c in cs:
        kw = c["keywords"]
        if isinstance(kw, str):
            try:
                kw = json.loads(kw)
            except ValueError:
                kw = [kw]
        c["keywords"] = " ".join(kw or [])
        c["image_url"] = f"/media/{c.pop('image')}" if c.get("image") else None
        c["enrolled"] = False
    return [c for c in cs if c["chapters_count"] > 0]  # un cours sans chapitre n'est pas suivable


@app.get("/api/reco/me")
def my_recommendations(user: CurrentUser = Depends(require_roles("USER"))):
    prefs = {r["domain"]: r["level"] for r in rows(AUTH, "SELECT domain, level FROM accounts_learnerdomainlevel WHERE user_id = :u", u=user.id)}
    courses = published_courses()
    enrolled = {r["course_id"]: r["completed_at"] is not None for r in rows(LEARNING, "SELECT course_id, completed_at FROM courses_enrollment WHERE user_id = :u", u=user.id)}
    # Moyenne des quiz par domaine (le domaine vient du cours, la note du service quiz) : actualisée à chaque évaluation.
    domain_of = {r["id"]: r["domain"] for r in rows(LEARNING, "SELECT id, domain FROM courses_course")}
    per_domain = defaultdict(list)
    for a in rows(QUIZ, "SELECT q.course_id, a.score FROM attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE a.user_id = :u", u=user.id):
        if a["course_id"] in domain_of:
            per_domain[domain_of[a["course_id"]]].append(a["score"])
    domain_avg = {d: round(sum(s) / len(s), 2) for d, s in per_domain.items()}
    enrollments = rows(LEARNING, "SELECT user_id, course_id FROM courses_enrollment")
    try:  # domaines ajoutés par l'administrateur : libellés pour les motifs de recommandation
        DOMAIN_LABEL.update({r["code"]: r["short_label"] for r in rows(LEARNING, "SELECT code, short_label FROM courses_domainref")})
    except Exception:
        pass
    return recommend(prefs, courses, enrolled, domain_avg, enrollments, settings.collab_min_enrollments)


@app.get("/api/reco/admin/stats")
def admin_stats(_: CurrentUser = Depends(require_roles("ADMIN"))):
    n_enr = rows(LEARNING, "SELECT COUNT(*) AS n FROM courses_enrollment")[0]["n"]
    return {
        "users_with_profile": rows(AUTH, "SELECT COUNT(DISTINCT user_id) AS n FROM accounts_learnerdomainlevel")[0]["n"],
        "published_courses": len(published_courses()),
        "enrollments": n_enr,
        "collaborative_active": n_enr >= settings.collab_min_enrollments,
    }
