from typing import Optional, List
from pydantic import BaseModel
from datetime import datetime

class ResourceBase(BaseModel):
    title: str
    description: Optional[str] = None
    resource_type: str  # pdf, video, course, exercise, solution, tutorial, link
    level: str = "debutant"  # debutant, intermediaire, avance
    file_url: Optional[str] = None
    external_url: Optional[str] = None
    content_text: Optional[str] = None

class ResourceCreate(ResourceBase):
    course_id: int

class ResourceOut(ResourceBase):
    id: int
    course_id: int
    created_at: datetime

    class Config:
        from_attributes = True

class CourseBase(BaseModel):
    title: str
    description: Optional[str] = None
    subject: str  # e.g., Linux, Python, IA, Web, Mathématiques
    category: Optional[str] = "Général"
    level: str = "debutant"  # debutant, intermediaire, avance

class CourseCreate(CourseBase):
    pass

class CourseUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    subject: Optional[str] = None
    category: Optional[str] = None
    level: Optional[str] = None

class CourseOut(CourseBase):
    id: int
    teacher_id: Optional[int] = None
    teacher_name: Optional[str] = None
    created_at: datetime
    resources: List[ResourceOut] = []

    class Config:
        from_attributes = True
