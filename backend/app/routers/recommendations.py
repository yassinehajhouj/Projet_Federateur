from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import Course, Resource, User
from app.schemas.course import CourseOut, ResourceOut
from app.services.auth import get_current_user
from app.services.recommender import recommender_service

router = APIRouter(prefix="/api/recommendations", tags=["Recommandations"])

@router.get("/courses")
def get_recommendation_courses(db: Session = Depends(get_db)):
    courses = db.query(Course).all()
    results = []
    for c in courses:
        res_count = db.query(Resource).filter(Resource.course_id == c.id).count()
        results.append({
            "id": c.id,
            "title": c.title,
            "description": c.description,
            "subject": c.subject,
            "category": c.category,
            "resources_count": res_count,
            "available_levels": ["debutant", "intermediaire", "avance"]
        })
    return results


@router.get("/resources")
def get_recommended_resources(
    course_id: int = Query(...),
    level: str = Query(...),  # debutant, intermediaire, avance
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable.")

    resources = recommender_service.get_course_resources(db, course_id, level)
    
    # Group by resource category for clean display
    formatted = []
    for r in resources:
        formatted.append({
            "id": r.id,
            "course_id": r.course_id,
            "course_title": course.title,
            "title": r.title,
            "description": r.description,
            "resource_type": r.resource_type,
            "level": r.level,
            "file_url": r.file_url,
            "external_url": r.external_url,
            "content_text": r.content_text,
            "created_at": r.created_at
        })

    return {
        "course": {
            "id": course.id,
            "title": course.title,
            "subject": course.subject,
            "category": course.category
        },
        "selected_level": level.lower(),
        "total_resources": len(formatted),
        "resources": formatted
    }


@router.get("/adaptive")
def get_adaptive_recommendations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Returns AI-driven personalized recommendations based on the student's past quiz results,
    learning history, and detected weaknesses.
    """
    return recommender_service.get_personalized_recommendations(db, current_user.id)
