import os
import shutil
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import Resource, Course, User, ActivityLog
from app.schemas.course import ResourceOut, ResourceCreate
from app.services.auth import get_current_user
from app.config import settings

router = APIRouter(prefix="/api/resources", tags=["Ressources"])

@router.get("", response_model=List[ResourceOut])
def list_resources(
    course_id: Optional[int] = None,
    level: Optional[str] = None,
    resource_type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    query = db.query(Resource)
    if course_id:
        query = query.filter(Resource.course_id == course_id)
    if level:
        query = query.filter(Resource.level == level.lower())
    if resource_type:
        query = query.filter(Resource.resource_type == resource_type.lower())
    return query.order_by(Resource.created_at.desc()).all()


@router.post("", response_model=ResourceOut)
def create_resource(
    course_id: int = Form(...),
    title: str = Form(...),
    description: Optional[str] = Form(None),
    resource_type: str = Form(...),
    level: str = Form("debutant"),
    external_url: Optional[str] = Form(None),
    content_text: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["enseignant", "admin"]:
        raise HTTPException(status_code=403, detail="Autorisation refusée.")

    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable.")

    file_url = None
    if file and file.filename:
        ext = file.filename.split('.')[-1].lower()
        safe_name = f"res_{course_id}_{os.urandom(6).hex()}.{ext}"
        dest_path = settings.UPLOAD_PATH / safe_name
        with open(dest_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        file_url = f"/uploads/{safe_name}"

    resource = Resource(
        course_id=course_id,
        title=title,
        description=description,
        resource_type=resource_type.lower(),
        level=level.lower(),
        file_url=file_url,
        external_url=external_url,
        content_text=content_text
    )
    db.add(resource)
    db.commit()
    db.refresh(resource)

    # Activity log
    log = ActivityLog(
        user_id=current_user.id,
        activity_type="resource_add",
        title=f"Ajout de ressource ({resource.resource_type}) : {resource.title}"
    )
    db.add(log)
    db.commit()

    return resource


@router.delete("/{resource_id}")
def delete_resource(
    resource_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resource = db.query(Resource).filter(Resource.id == resource_id).first()
    if not resource:
        raise HTTPException(status_code=404, detail="Ressource introuvable.")

    course = db.query(Course).filter(Course.id == resource.course_id).first()
    if current_user.role != "admin" and (not course or course.teacher_id != current_user.id):
        raise HTTPException(status_code=403, detail="Autorisation refusée.")

    db.delete(resource)
    db.commit()
    return {"message": "Ressource supprimée avec succès."}
