from typing import List, Optional
from pydantic import BaseModel, EmailStr, field_validator
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import User, Course, Resource, PlatformSetting, ActivityLog
from app.schemas.user import UserOut, validate_password_strength
from app.services.auth import get_current_user, get_password_hash
from app.services.ollama_service import ollama_service
from app.config import settings

router = APIRouter(prefix="/api/admin", tags=["Administration"])

class AdminUserCreate(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    password: str
    role: str = "apprenant"

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: str) -> str:
        return validate_password_strength(value)

    @field_validator("role")
    @classmethod
    def validate_role(cls, value: str) -> str:
        role = value.lower()
        if role not in {"apprenant", "enseignant", "admin"}:
            raise ValueError("Rôle invalide.")
        return role

class AdminUserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_password(cls, value: Optional[str]) -> Optional[str]:
        if value:
            return validate_password_strength(value)
        return value

    @field_validator("role")
    @classmethod
    def validate_role(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return value
        role = value.lower()
        if role not in {"apprenant", "enseignant", "admin"}:
            raise ValueError("Rôle invalide.")
        return role

class AISettingsUpdate(BaseModel):
    selected_model: str
    temperature: Optional[float] = 0.3

def ensure_admin(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès strictement réservé aux administrateurs."
        )
    return current_user

# 1. USERS MANAGEMENT
@router.get("/users", response_model=List[UserOut])
def list_users(
    role: Optional[str] = None,
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    query = db.query(User)
    if role:
        query = query.filter(User.role == role.lower())
    return query.order_by(User.created_at.desc()).all()


@router.post("/users", response_model=UserOut)
def create_user_by_admin(
    payload: AdminUserCreate,
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Cette adresse e-mail existe déjà.")

    user = User(
        first_name=payload.first_name,
        last_name=payload.last_name,
        email=payload.email.lower(),
        password_hash=get_password_hash(payload.password),
        role=payload.role.lower(),
        bio=f"Compte {payload.role.capitalize()} créé par l'administrateur.",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    log = ActivityLog(
        user_id=admin.id,
        activity_type="admin_action",
        title=f"Création de l'utilisateur {user.email} ({user.role})"
    )
    db.add(log)
    db.commit()

    return user


@router.put("/users/{user_id}", response_model=UserOut)
def update_user_by_admin(
    user_id: int,
    payload: AdminUserUpdate,
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    if payload.first_name is not None:
        user.first_name = payload.first_name
    if payload.last_name is not None:
        user.last_name = payload.last_name
    if payload.role is not None:
        user.role = payload.role.lower()
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.password:
        user.password_hash = get_password_hash(payload.password)

    db.commit()
    db.refresh(user)
    return user


@router.delete("/users/{user_id}")
def delete_user_by_admin(
    user_id: int,
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Impossible de supprimer votre propre compte administrateur.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable.")

    db.delete(user)
    db.commit()
    return {"message": "Utilisateur supprimé avec succès."}


# 2. AI CONFIGURATION & OLLAMA SUPERVISION
@router.get("/ai-settings")
def get_ai_settings(
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    is_online = ollama_service.is_available()
    available_models = ollama_service.list_models()

    # Query active model from db or default
    setting = db.query(PlatformSetting).filter(PlatformSetting.key == "active_ollama_model").first()
    active_model = setting.value if setting else settings.OLLAMA_DEFAULT_MODEL

    return {
        "status": "online" if is_online else "offline",
        "service_url": settings.OLLAMA_BASE_URL,
        "active_model": active_model,
        "embedding_model": settings.OLLAMA_EMBED_MODEL,
        "available_models": available_models,
        "rag_enabled": True,
        "learning_analytics_enabled": True
    }


@router.post("/ai-settings")
def update_ai_settings(
    payload: AISettingsUpdate,
    admin: User = Depends(ensure_admin),
    db: Session = Depends(get_db)
):
    setting = db.query(PlatformSetting).filter(PlatformSetting.key == "active_ollama_model").first()
    if not setting:
        setting = PlatformSetting(
            key="active_ollama_model",
            value=payload.selected_model,
            description="Modèle Ollama actif pour la génération"
        )
        db.add(setting)
    else:
        setting.value = payload.selected_model

    # Also update in runtime service
    settings.OLLAMA_DEFAULT_MODEL = payload.selected_model
    ollama_service.default_model = payload.selected_model

    db.commit()
    return {
        "message": f"Modèle Ollama configuré avec succès : {payload.selected_model}",
        "active_model": payload.selected_model
    }


@router.post("/ai-test")
def test_ai_inference(
    prompt: Optional[str] = "Explique en deux phrases le rôle d'un système d'apprentissage adaptatif.",
    admin: User = Depends(ensure_admin)
):
    try:
        reply = ollama_service.generate(prompt=prompt, temperature=0.3)
        return {
            "success": True,
            "prompt": prompt,
            "response": reply,
            "model_used": ollama_service.default_model
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "model_used": ollama_service.default_model
        }
