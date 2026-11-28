from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .db import AUTH, LEARNING, QUIZ, rows
from .security import CurrentUser, current_user, require_roles

app = FastAPI(title="LearnTEA learning analytics", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])

PASS = 7
STRUGGLING_BELOW = 5


@app.get("/health")
def health():
    return {"service": "analytics", "status": "ok"}


def avg(values):
    values = [v for v in values if v is not None]
    return round(sum(values) / len(values), 2) if values else None


def day(v) -> str:
    return str(v)[:10]


def streak(days: set[str]) -> int:
    """Jours consécutifs d'activité (aujourd'hui ou hier compris)."""
    d = date.today()
    if d.isoformat() not in days:
        d -= timedelta(days=1)
    n = 0
    while d.isoformat() in days:
        n, d = n + 1, d - timedelta(days=1)
    return n


# ======================= Apprenant =======================
@app.get("/api/analytics/me")
def my_analytics(user: CurrentUser = Depends(current_user)):
    attempts = rows(QUIZ, """SELECT a.id, a.score, a.band, a.submitted_at, a.duration_seconds, q.course_id, q.chapter_id
                             FROM attempts a JOIN quizzes q ON q.id = a.quiz_id
                             WHERE a.user_id = :u ORDER BY a.submitted_at""", u=user.id)
    concepts = rows(QUIZ, "SELECT concept, mastered_count, failed_count FROM concept_mastery WHERE user_id = :u", u=user.id)
    by_course = defaultdict(list)
    for a in attempts:
        by_course[a["course_id"]].append(a["score"])
    titles = {r["id"]: r["title"] for r in rows(LEARNING, "SELECT id, title FROM courses_course")} if by_course else {}
    return {
        "kpis": {
            "quizzes_taken": len(attempts), "avg_score": avg([a["score"] for a in attempts]),
            "pass_rate": round(100 * sum(a["score"] >= PASS for a in attempts) / len(attempts)) if attempts else None,
            "study_seconds": sum(a["duration_seconds"] or 0 for a in attempts),
            "streak_days": streak({day(a["submitted_at"]) for a in attempts}),
        },
        "scores_over_time": [{"date": day(a["submitted_at"]), "score": a["score"]} for a in attempts[-30:]],
        "by_course": [{"course_id": cid, "title": titles.get(cid, f"Cours {cid}"), "avg_score": avg(s), "attempts": len(s)} for cid, s in by_course.items()],
        "concepts": {
            "mastered": [c for c in concepts if c["mastered_count"] > c["failed_count"]],
            "difficult": sorted([c for c in concepts if c["failed_count"] > 0 and c["failed_count"] >= c["mastered_count"]],
                                key=lambda c: -c["failed_count"]),
        },
    }


# ======================= Enseignant =======================
def teacher_course_ids(user: CurrentUser) -> list[dict]:
    if user.role == "ADMIN":
        return rows(LEARNING, "SELECT id, title, status, teacher_id FROM courses_course")
    return rows(LEARNING, "SELECT id, title, status, teacher_id FROM courses_course WHERE teacher_id = :t", t=user.id)


def enrollment_progress(course_ids: list[int]) -> dict[int, dict]:
    """Par inscription : chapitres terminés (quiz avancé réussi), progression, activité."""
    if not course_ids:
        return {}
    ids = ",".join(str(int(i)) for i in course_ids)
    chapters = {r["course_id"]: r["n"] for r in rows(LEARNING, f"SELECT course_id, COUNT(*) AS n FROM courses_chapter WHERE course_id IN ({ids}) GROUP BY course_id")}
    enr = rows(LEARNING, f"SELECT id, user_id, course_id, last_activity_at, completed_at FROM courses_enrollment WHERE course_id IN ({ids})")
    prog = rows(LEARNING, f"""SELECT p.enrollment_id, p.advanced_passed, p.status, p.attempts, p.first_viewed_at
                              FROM courses_chapterprogress p JOIN courses_enrollment e ON e.id = p.enrollment_id WHERE e.course_id IN ({ids})""")
    per = defaultdict(list)
    for p in prog:
        per[p["enrollment_id"]].append(p)
    out = {}
    for e in enr:
        ps, n = per.get(e["id"], []), chapters.get(e["course_id"], 0)
        done = sum(1 for p in ps if p["advanced_passed"])
        out[e["id"]] = {**e, "chapters_done": done, "progress": round(100 * done / n) if n else 0,
                        "started": any(p["first_viewed_at"] or p["attempts"] or p["status"] in ("READ", "VALIDATED") for p in ps)}
    return out


@app.get("/api/analytics/teacher/overview")
def teacher_overview(user: CurrentUser = Depends(require_roles("TEACHER", "ADMIN"))):
    courses = teacher_course_ids(user)
    ids = [c["id"] for c in courses]
    ep = enrollment_progress(ids)
    month_ago = (datetime.now(timezone.utc) - timedelta(days=30)).date().isoformat()
    attempts = rows(QUIZ, f"""SELECT a.user_id, a.score FROM attempts a JOIN quizzes q ON q.id = a.quiz_id
                              WHERE q.course_id IN ({",".join(map(str, ids)) or "0"})""")
    per_user = defaultdict(list)
    for a in attempts:
        per_user[a["user_id"]].append(a["score"])
    by_course = defaultdict(list)
    for e in ep.values():
        by_course[e["course_id"]].append(e)
    return {
        "kpis": {
            "published_courses": sum(c["status"] == "PUBLISHED" for c in courses),
            "draft_courses": sum(c["status"] != "PUBLISHED" for c in courses),
            "enrolled": len(ep),
            "new_this_month": len(rows(LEARNING, f"SELECT id FROM courses_enrollment WHERE course_id IN ({','.join(map(str, ids)) or '0'}) AND enrolled_at >= :d", d=month_ago)),
            "pass_rate": round(100 * sum(a["score"] >= PASS for a in attempts) / len(attempts)) if attempts else None,
            "struggling": sum(1 for s in per_user.values() if avg(s) is not None and avg(s) < STRUGGLING_BELOW),
        },
        "courses": [{"id": c["id"], "title": c["title"], "status": c["status"], "enrolled": len(by_course[c["id"]]),
                     "avg_progress": round(avg([e["progress"] for e in by_course[c["id"]]]) or 0)} for c in courses],
    }


@app.get("/api/analytics/teacher/courses/{course_id}")
def teacher_course(course_id: int, user: CurrentUser = Depends(require_roles("TEACHER", "ADMIN"))):
    course = next((c for c in teacher_course_ids(user) if c["id"] == course_id), None)
    if course is None:  # un enseignant ne voit QUE ses cours (404 pour ne rien révéler)
        raise HTTPException(404, "Cours introuvable.")
    ep = list(enrollment_progress([course_id]).values())
    chapters = rows(LEARNING, "SELECT id, \"order\" AS ord, title FROM courses_chapter WHERE course_id = :c ORDER BY \"order\"", c=course_id)
    attempts = rows(QUIZ, "SELECT a.user_id, a.score, q.chapter_id FROM attempts a JOIN quizzes q ON q.id = a.quiz_id WHERE q.course_id = :c", c=course_id)
    views = rows(LEARNING, "SELECT COUNT(*) AS n FROM courses_courseview WHERE course_id = :c", c=course_id)[0]["n"]
    by_ch, by_user = defaultdict(list), defaultdict(list)
    for a in attempts:
        by_ch[a["chapter_id"]].append(a["score"])
        by_user[a["user_id"]].append(a["score"])
    concepts = defaultdict(list)
    for c in rows(QUIZ, "SELECT user_id, concept, mastered_count, failed_count FROM concept_mastery WHERE course_id = :c", c=course_id):
        if c["failed_count"] > c["mastered_count"]:
            concepts[c["user_id"]].append((c["failed_count"], c["concept"]))
    names = {}
    if ep:
        uids = ",".join(str(int(e["user_id"])) for e in ep)
        names = {u["id"]: u for u in rows(AUTH, f"SELECT id, first_name, last_name, email FROM accounts_user WHERE id IN ({uids})")}
    completed = sum(1 for e in ep if e["completed_at"])
    return {
        "course": {"id": course_id, "title": course["title"]},
        "kpis": {"views": views, "enrolled": len(ep), "started": sum(e["started"] for e in ep), "completed": completed,
                 "completion_rate": round(100 * completed / len(ep)) if ep else 0, "avg_quiz": avg([a["score"] for a in attempts])},
        "chapters": [{"id": c["id"], "order": c["ord"], "title": c["title"], "attempts": len(by_ch[c["id"]]), "avg_score": avg(by_ch[c["id"]]),
                      "pass_rate": round(100 * sum(s >= PASS for s in by_ch[c["id"]]) / len(by_ch[c["id"]])) if by_ch[c["id"]] else 0} for c in chapters],
        "learners": [{
            "user_id": e["user_id"], "name": f"{names.get(e['user_id'], {}).get('first_name', '?')} {names.get(e['user_id'], {}).get('last_name', '')}".strip(),
            "email": names.get(e["user_id"], {}).get("email", ""), "progress": e["progress"], "chapters_done": e["chapters_done"],
            "avg_score": avg(by_user[e["user_id"]]), "attempts": len(by_user[e["user_id"]]),
            "difficulties": [c for _, c in sorted(concepts[e["user_id"]], reverse=True)[:4]],
            "last_activity": e["last_activity_at"],
            "struggling": avg(by_user[e["user_id"]]) is not None and avg(by_user[e["user_id"]]) < STRUGGLING_BELOW,
        } for e in sorted(ep, key=lambda x: str(x["last_activity_at"]), reverse=True)],
    }


# ======================= Administrateur =======================
@app.get("/api/analytics/admin/overview")
def admin_overview(_: CurrentUser = Depends(require_roles("ADMIN"))):
    since = (datetime.now(timezone.utc) - timedelta(days=30)).date().isoformat()
    quizzes = rows(QUIZ, "SELECT COUNT(*) AS n, AVG(score) AS s FROM attempts")[0]
    q_by_day = {day(r["d"]): r["n"] for r in rows(QUIZ, "SELECT DATE(submitted_at) AS d, COUNT(*) AS n FROM attempts WHERE submitted_at >= :s GROUP BY DATE(submitted_at)", s=since)}
    e_by_day = {day(r["d"]): r["n"] for r in rows(LEARNING, "SELECT DATE(enrolled_at) AS d, COUNT(*) AS n FROM courses_enrollment WHERE enrolled_at >= :s GROUP BY DATE(enrolled_at)", s=since)}
    today = datetime.now(timezone.utc).date()
    days = [(today - timedelta(days=i)).isoformat() for i in range(29, -1, -1)]
    return {
        "quizzes_done": quizzes["n"], "avg_score": round(quizzes["s"], 2) if quizzes["s"] is not None else None,
        "activity": [{"date": d[5:], "quizzes": q_by_day.get(d, 0), "enrollments": e_by_day.get(d, 0)} for d in days],
        "by_domain": rows(LEARNING, "SELECT c.domain AS domain, COUNT(e.id) AS enrollments FROM courses_course c JOIN courses_enrollment e ON e.course_id = c.id GROUP BY c.domain"),
        "top_courses": rows(LEARNING, "SELECT c.title AS title, COUNT(e.id) AS enrolled FROM courses_course c JOIN courses_enrollment e ON e.course_id = c.id GROUP BY c.id, c.title ORDER BY enrolled DESC LIMIT 6"),
    }


@app.get("/api/analytics/admin/activity")
def admin_activity(limit: int = 60, _: CurrentUser = Depends(require_roles("ADMIN"))):
    """Journal récent d'activité (inscriptions, quiz, chapitres validés) avec le nom des utilisateurs."""
    limit = max(1, min(limit, 200))
    events = []
    for r in rows(QUIZ, "SELECT a.user_id, a.score, a.submitted_at AS at, q.course_id, q.kind FROM attempts a JOIN quizzes q ON q.id = a.quiz_id "
                        "WHERE a.submitted_at IS NOT NULL ORDER BY a.submitted_at DESC LIMIT :n", n=limit):
        events.append({"type": "quiz", "user_id": r["user_id"], "course_id": r["course_id"], "at": r["at"], "detail": f"Quiz {r['kind'].lower()} : {r['score']}/10"})
    for r in rows(LEARNING, "SELECT user_id, course_id, enrolled_at AS at FROM courses_enrollment ORDER BY enrolled_at DESC LIMIT :n", n=limit):
        events.append({"type": "enrollment", "user_id": r["user_id"], "course_id": r["course_id"], "at": r["at"], "detail": "Inscription au cours"})
    for r in rows(LEARNING, "SELECT e.user_id, e.course_id, p.validated_at AS at FROM courses_chapterprogress p JOIN courses_enrollment e ON e.id = p.enrollment_id "
                            "WHERE p.validated_at IS NOT NULL ORDER BY p.validated_at DESC LIMIT :n", n=limit):
        events.append({"type": "chapter", "user_id": r["user_id"], "course_id": r["course_id"], "at": r["at"], "detail": "Chapitre validé"})
    events.sort(key=lambda e: str(e["at"]), reverse=True)
    events = events[:limit]
    uids = sorted({int(e["user_id"]) for e in events})
    names = {u["id"]: f"{u['first_name']} {u['last_name']}".strip() for u in rows(AUTH, f"SELECT id, first_name, last_name FROM accounts_user WHERE id IN ({','.join(map(str, uids))})")} if uids else {}
    titles = {c["id"]: c["title"] for c in rows(LEARNING, "SELECT id, title FROM courses_course")}
    return [{**e, "at": str(e["at"]), "user": names.get(e["user_id"], f"Utilisateur {e['user_id']}"), "course": titles.get(e["course_id"], f"Cours {e['course_id']}")} for e in events]
