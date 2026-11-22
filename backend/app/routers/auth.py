import os
import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.entities import User, ActivityLog
from app.schemas.user import UserRegister, UserLogin, UserUpdate, UserOut, Token
from app.services.auth import (
    get_password_hash, verify_password, create_access_token, get_current_user
)
from app.config import settings

router = APIRouter(prefix="/api/auth", tags=["Authentification"])

@router.post("/register", response_model=Token)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    if user_in.password != user_in.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La confirmation du mot de passe ne correspond pas au mot de passe saisi."
        )

    # Check if email exists
    existing = db.query(User).filter(User.email == user_in.email.lower()).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Une adresse e-mail identique est déjà enregistrée sur la plateforme."
        )

    hashed_pw = get_password_hash(user_in.password)
    user = User(
        first_name=user_in.first_name,
        last_name=user_in.last_name,
        email=user_in.email.lower(),
        password_hash=hashed_pw,
        role=user_in.role.lower(),
        bio=f"Membre {user_in.role.capitalize()} sur LearnTAE.",
        is_active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # Log activity
    log = ActivityLog(
        user_id=user.id,
        activity_type="login",
        title=f"Création de compte ({user.role.capitalize()})"
    )
    db.add(log)
    db.commit()

    token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.post("/login", response_model=Token)
def login(login_data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == login_data.email.lower()).first()
    if not user or not verify_password(login_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Adresse e-mail ou mot de passe incorrect."
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Votre compte a été désactivé par l'administrateur."
        )

    # Log activity
    log = ActivityLog(
        user_id=user.id,
        activity_type="login",
        title="Connexion à la plateforme"
    )
    db.add(log)
    db.commit()

    token = create_access_token(data={"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@router.put("/profile", response_model=UserOut)
def update_profile(
    user_update: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if user_update.first_name is not None and len(user_update.first_name.strip()) > 0:
        current_user.first_name = user_update.first_name.strip()
    if user_update.last_name is not None and len(user_update.last_name.strip()) > 0:
        current_user.last_name = user_update.last_name.strip()
    if user_update.bio is not None:
        current_user.bio = user_update.bio
    if user_update.avatar is not None:
        current_user.avatar = user_update.avatar
    if user_update.password:
        current_user.password_hash = get_password_hash(user_update.password)

    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/avatar", response_model=UserOut)
def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    ext = file.filename.split('.')[-1].lower() if '.' in file.filename else "jpg"
    safe_name = f"avatar_user_{current_user.id}_{os.urandom(4).hex()}.{ext}"
    dest_path = settings.UPLOAD_PATH / safe_name

    with open(dest_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    current_user.avatar = f"/uploads/{safe_name}"
    db.commit()
    db.refresh(current_user)
    return current_user
