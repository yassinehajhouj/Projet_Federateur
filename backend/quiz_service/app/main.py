from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .clients import AI, Learning, get_ai, get_learning
from .db import get_db, init_db
from .models import Answer, Attempt, ConceptMastery, Question, Quiz
from .scoring import PASS_SCORE, band_of, is_correct, score_out_of_10
from .security import CurrentUser, current_user, require_roles


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="LearnTEA quiz service", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173"], allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health():
    return {"service": "quiz", "status": "ok"}


def public_quiz(quiz: Quiz) -> dict:
    """Le quiz envoyé à l'apprenant ne contient JAMAIS les bonnes réponses."""
    return {
        "quiz_id": quiz.id, "kind": quiz.kind, "chapter_id": quiz.chapter_id,
        "questions": [{"id": q.id, "position": q.position, "type": q.type, "text": q.text, "choices": q.choices}
                      for q in sorted(quiz.questions, key=lambda q: q.position)],
    }


class GenerateIn(BaseModel):
    chapter_id: int
    kind: str = Field(default="STANDARD", pattern="^(STANDARD|ADVANCED|REMEDIAL)$")


@app.post("/api/quiz/generate")
def generate(body: GenerateIn, user: CurrentUser = Depends(require_roles("USER")), db: Session = Depends(get_db),
             learning: Learning = Depends(get_learning), ai: AI = Depends(get_ai)):
    access = learning.chapter_access(user.id, body.chapter_id)
    if not access.get("allowed"):
        raise HTTPException(403, "Terminez la lecture du chapitre (et vérifiez votre inscription) avant de passer le quiz.")
    if body.kind == "ADVANCED" and access.get("status") != "VALIDATED":
        raise HTTPException(403, "Le quiz avancé est accessible une fois le chapitre validé (score ≥ 7/10).")
    course_id = access["course_id"]

    weak: list[str] = []
    if body.kind in ("REMEDIAL", "ADVANCED"):
        rows = db.scalars(select(ConceptMastery).where(ConceptMastery.user_id == user.id, ConceptMastery.course_id == course_id)
                          .order_by(ConceptMastery.failed_count.desc()).limit(5)).all()
        weak = [r.concept for r in rows if r.failed_count > r.mastered_count] if body.kind == "REMEDIAL" else []

    generated = ai.generate_quiz(body.chapter_id, body.kind, weak)
    quiz = Quiz(chapter_id=body.chapter_id, course_id=course_id, user_id=user.id, kind=body.kind,
                difficulty={"REMEDIAL": 1, "STANDARD": 2, "ADVANCED": 3}[body.kind])
    for i, q in enumerate(generated["questions"], start=1):
        quiz.questions.append(Question(position=i, type=q["type"], text=q["text"], choices=q["choices"], correct=q["correct"],
                                       explanation=q.get("explanation", ""), concept=q.get("concept", ""), source_refs=q.get("source_refs", [])))
    db.add(quiz)
    db.commit()
    return public_quiz(quiz)


class AnswerIn(BaseModel):
    question_id: int
    response: list = []


class SubmitIn(BaseModel):
    answers: list[AnswerIn]
    duration_seconds: int = Field(default=0, ge=0, le=6 * 3600)


@app.post("/api/quiz/{quiz_id}/submit")
def submit(quiz_id: int, body: SubmitIn, user: CurrentUser = Depends(require_roles("USER")), db: Session = Depends(get_db),
           learning: Learning = Depends(get_learning)):
    quiz = db.get(Quiz, quiz_id)
    if not quiz or quiz.user_id != user.id:
        raise HTTPException(404, "Quiz introuvable.")
    if db.scalar(select(func.count(Attempt.id)).where(Attempt.quiz_id == quiz.id, Attempt.user_id == user.id)):
        raise HTTPException(409, "Ce quiz a déjà été soumis. Générez-en un nouveau.")
    given = {a.question_id: a.response for a in body.answers}
    n_prev = db.scalar(select(func.count(Attempt.id)).join(Quiz).where(Attempt.user_id == user.id, Quiz.chapter_id == quiz.chapter_id)) or 0

    attempt = Attempt(quiz_id=quiz.id, user_id=user.id, attempt_no=n_prev + 1, started_at=datetime.now(timezone.utc),
                      submitted_at=datetime.now(timezone.utc), duration_seconds=body.duration_seconds)
    results, n_ok = [], 0
    for q in sorted(quiz.questions, key=lambda q: q.position):
        resp = given.get(q.id, [])
        ok = is_correct(q.type, q.correct, resp)
        n_ok += ok
        attempt.answers.append(Answer(question_id=q.id, response=resp, is_correct=ok))
        results.append({"question_id": q.id, "type": q.type, "text": q.text, "choices": q.choices, "response": resp,
                        "correct": q.correct, "is_correct": ok, "explanation": q.explanation, "concept": q.concept})
        if q.concept:
            cm = db.scalar(select(ConceptMastery).where(ConceptMastery.user_id == user.id, ConceptMastery.course_id == quiz.course_id,
                                                        ConceptMastery.concept == q.concept))
            if cm is None:
                cm = ConceptMastery(user_id=user.id, course_id=quiz.course_id, concept=q.concept, mastered_count=0, failed_count=0)
                db.add(cm)
            if ok:
                cm.mastered_count += 1
            else:
                cm.failed_count += 1
    total = len(results)
    attempt.score = score_out_of_10(n_ok, total)
    attempt.band = band_of(attempt.score)
    db.add(attempt)
    db.commit()

    progress = learning.report({"user_id": user.id, "chapter_id": quiz.chapter_id, "kind": quiz.kind,
                                "score": attempt.score, "duration_seconds": body.duration_seconds})
    return {"attempt_id": attempt.id, "score": attempt.score, "total": 10, "correct_count": n_ok, "question_count": total,
            "band": attempt.band, "passed": attempt.score >= PASS_SCORE, "results": results, "progress": progress}


@app.post("/api/quiz/attempts/{attempt_id}/remediation")
def remediation(attempt_id: int, user: CurrentUser = Depends(require_roles("USER")), db: Session = Depends(get_db),
                ai: AI = Depends(get_ai)):
    attempt = db.get(Attempt, attempt_id)
    if not attempt or attempt.user_id != user.id:
        raise HTTPException(404, "Tentative introuvable.")
    quiz = db.get(Quiz, attempt.quiz_id)
    qs = {q.id: q for q in quiz.questions}
    wrong = [{"text": qs[a.question_id].text, "concept": qs[a.question_id].concept, "explanation": qs[a.question_id].explanation}
             for a in attempt.answers if not a.is_correct]
    return ai.remediation(quiz.chapter_id, attempt.band, wrong)


@app.get("/api/quiz/history")
def history(chapter_id: int | None = None, user: CurrentUser = Depends(current_user), db: Session = Depends(get_db)):
    q = select(Attempt, Quiz).join(Quiz, Quiz.id == Attempt.quiz_id).where(Attempt.user_id == user.id)
    if chapter_id:
        q = q.where(Quiz.chapter_id == chapter_id)
    rows = db.execute(q.order_by(Attempt.submitted_at.desc()).limit(100)).all()
    return [{"attempt_id": a.id, "chapter_id": qz.chapter_id, "course_id": qz.course_id, "kind": qz.kind, "score": a.score,
             "band": a.band, "attempt_no": a.attempt_no, "submitted_at": a.submitted_at} for a, qz in rows]


@app.get("/api/quiz/course-report/{course_id}")
def course_report(course_id: int, user: CurrentUser = Depends(require_roles("USER")), db: Session = Depends(get_db)):
    """Bilan de l'apprenant sur un cours : taux de réussite, compétences acquises, points à améliorer."""
    atts = db.execute(select(Attempt, Quiz).join(Quiz, Quiz.id == Attempt.quiz_id)
                      .where(Attempt.user_id == user.id, Quiz.course_id == course_id)).all()
    cm = db.scalars(select(ConceptMastery).where(ConceptMastery.user_id == user.id, ConceptMastery.course_id == course_id)).all()
    passed = sum(1 for a, _ in atts if (a.score or 0) >= PASS_SCORE)
    return {
        "attempts": len(atts),
        "success_rate": round(100 * passed / len(atts)) if atts else None,
        "skills_acquired": [c.concept for c in sorted(cm, key=lambda c: -c.mastered_count) if c.mastered_count > c.failed_count],
        "to_improve": [c.concept for c in sorted(cm, key=lambda c: -c.failed_count) if c.failed_count >= c.mastered_count and c.failed_count > 0],
    }


@app.get("/api/quiz/admin/stats")
def admin_stats(_: CurrentUser = Depends(require_roles("ADMIN")), db: Session = Depends(get_db)):
    bands = dict(db.execute(select(Attempt.band, func.count(Attempt.id)).group_by(Attempt.band)).all())
    return {"quizzes": db.scalar(select(func.count(Quiz.id))) or 0, "attempts": db.scalar(select(func.count(Attempt.id))) or 0,
            "avg_score": round(db.scalar(select(func.avg(Attempt.score))) or 0, 2) or None, "by_band": bands}
