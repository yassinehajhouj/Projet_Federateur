from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import Course, Resource, User, Enrollment, ActivityLog
from app.schemas.course import CourseCreate, CourseUpdate, CourseOut
from app.services.auth import get_current_user

router = APIRouter(prefix="/api/courses", tags=["Cours"])

@router.get("", response_model=List[CourseOut])
def list_courses(
    subject: Optional[str] = None,
    level: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Course)
    if subject:
        query = query.filter(Course.subject.ilike(f"%{subject}%"))
    if level:
        query = query.filter(Course.level == level.lower())
    
    courses = query.order_by(Course.created_at.desc()).all()
    result = []
    for c in courses:
        teacher = db.query(User).filter(User.id == c.teacher_id).first() if c.teacher_id else None
        c_dict = {
            "id": c.id,
            "title": c.title,
            "description": c.description,
            "subject": c.subject,
            "category": c.category,
            "level": c.level,
            "teacher_id": c.teacher_id,
            "teacher_name": f"{teacher.first_name} {teacher.last_name}" if teacher else "Équipe LearnTAE",
            "created_at": c.created_at,
            "resources": c.resources
        }
        result.append(c_dict)
    return result


@router.get("/{course_id}", response_model=CourseOut)
def get_course(course_id: int, db: Session = Depends(get_db)):
    c = db.query(Course).filter(Course.id == course_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Cours introuvable.")
    teacher = db.query(User).filter(User.id == c.teacher_id).first() if c.teacher_id else None
    return {
        "id": c.id,
        "title": c.title,
        "description": c.description,
        "subject": c.subject,
        "category": c.category,
        "level": c.level,
        "teacher_id": c.teacher_id,
        "teacher_name": f"{teacher.first_name} {teacher.last_name}" if teacher else "Équipe LearnTAE",
        "created_at": c.created_at,
        "resources": c.resources
    }


@router.post("", response_model=CourseOut)
def create_course(
    course_in: CourseCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["enseignant", "admin"]:
        raise HTTPException(status_code=403, detail="Seuls les enseignants et administrateurs peuvent créer des cours.")

    course = Course(
        title=course_in.title,
        description=course_in.description,
        subject=course_in.subject,
        category=course_in.category or "Général",
        level=course_in.level.lower() if course_in.level else "debutant",
        teacher_id=current_user.id
    )
    db.add(course)
    db.commit()
    db.refresh(course)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="course_create",
        title=f"Création du cours : {course.title}"
    )
    db.add(log)
    db.commit()

    return {
        "id": course.id,
        "title": course.title,
        "description": course.description,
        "subject": course.subject,
        "category": course.category,
        "level": course.level,
        "teacher_id": course.teacher_id,
        "teacher_name": f"{current_user.first_name} {current_user.last_name}",
        "created_at": course.created_at,
        "resources": []
    }


@router.put("/{course_id}", response_model=CourseOut)
def update_course(
    course_id: int,
    course_update: CourseUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable.")

    if current_user.role != "admin" and course.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Vous ne pouvez modifier que vos propres cours.")

    if course_update.title:
        course.title = course_update.title
    if course_update.description is not None:
        course.description = course_update.description
    if course_update.subject:
        course.subject = course_update.subject
    if course_update.category:
        course.category = course_update.category
    if course_update.level:
        course.level = course_update.level.lower()

    db.commit()
    db.refresh(course)
    teacher = db.query(User).filter(User.id == course.teacher_id).first() if course.teacher_id else None
    return {
        "id": course.id,
        "title": course.title,
        "description": course.description,
        "subject": course.subject,
        "category": course.category,
        "level": course.level,
        "teacher_id": course.teacher_id,
        "teacher_name": f"{teacher.first_name} {teacher.last_name}" if teacher else "Équipe LearnTAE",
        "created_at": course.created_at,
        "resources": course.resources
    }


@router.delete("/{course_id}")
def delete_course(
    course_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable.")

    if current_user.role != "admin" and course.teacher_id != current_user.id:
        raise HTTPException(status_code=403, detail="Vous ne pouvez supprimer que vos propres cours.")

    db.delete(course)
    db.commit()
    return {"message": "Cours supprimé avec succès."}


@router.post("/{course_id}/enroll")
def enroll_course(
    course_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable.")

    existing = db.query(Enrollment).filter(
        Enrollment.student_id == current_user.id,
        Enrollment.course_id == course_id
    ).first()

    if not existing:
        enrollment = Enrollment(student_id=current_user.id, course_id=course_id, progress=10.0)
        db.add(enrollment)
        log = ActivityLog(
            user_id=current_user.id,
            activity_type="course_view",
            title=f"Inscription au cours : {course.title}"
        )
        db.add(log)
        db.commit()
        return {"enrolled": True, "message": "Inscription réussie au cours."}

    return {"enrolled": True, "message": "Déjà inscrit à ce cours."}
