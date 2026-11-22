import json
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import (
    User, Course, Resource, Quiz, Summary, FlashcardSet, ActivityLog, Enrollment
)
from app.services.auth import get_current_user
from app.services.analytics_service import analytics_service

router = APIRouter(prefix="/api/analytics", tags=["Analytics & Suivi"])

@router.get("/student/dashboard")
def get_student_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return analytics_service.get_student_dashboard(db, current_user.id)


@router.get("/student/history")
def get_student_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Fetch all quizzes, summaries, flashcards
    quizzes = db.query(Quiz).filter(Quiz.user_id == current_user.id).order_by(Quiz.created_at.desc()).all()
    summaries = db.query(Summary).filter(Summary.user_id == current_user.id).order_by(Summary.created_at.desc()).all()
    flashcard_sets = db.query(FlashcardSet).filter(FlashcardSet.user_id == current_user.id).order_by(FlashcardSet.created_at.desc()).all()
    activities = db.query(ActivityLog).filter(ActivityLog.user_id == current_user.id).order_by(ActivityLog.created_at.desc()).limit(20).all()

    quizzes_data = []
    for q in quizzes:
        quizzes_data.append({
            "id": q.id,
            "title": q.title,
            "doc_name": q.doc_name,
            "quiz_type": q.quiz_type,
            "score": q.score,
            "completed": q.completed,
            "created_at": q.created_at
        })

    summaries_data = []
    for s in summaries:
        summaries_data.append({
            "id": s.id,
            "title": s.title,
            "doc_name": s.doc_name,
            "target_pages": s.target_pages,
            "snippet": s.content[:150] + "...",
            "created_at": s.created_at
        })

    flashcards_data = []
    for f in flashcard_sets:
        flashcards_data.append({
            "id": f.id,
            "title": f.title,
            "doc_name": f.doc_name,
            "cards_count": f.cards_count,
            "created_at": f.created_at
        })

    activities_data = []
    for a in activities:
        activities_data.append({
            "id": a.id,
            "type": a.activity_type,
            "title": a.title,
            "created_at": a.created_at
        })

    return {
        "quizzes": quizzes_data,
        "summaries": summaries_data,
        "flashcards": flashcards_data,
        "activities": activities_data
    }


@router.get("/teacher/tracking")
def get_teacher_tracking(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["enseignant", "admin"]:
        raise HTTPException(status_code=403, detail="Accès réservé aux enseignants.")
    return analytics_service.get_teacher_tracking(db, current_user.id)


@router.get("/admin/overview")
def get_admin_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Accès réservé aux administrateurs.")
    return analytics_service.get_admin_overview(db)
