import re
from typing import Optional
from pydantic import BaseModel, EmailStr, field_validator
from datetime import datetime

class UserRegister(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    password: str
    confirm_password: str
    role: str = "apprenant"  # "apprenant" ou "enseignant"

    @field_validator("first_name", "last_name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        if not v or len(v.strip()) < 2:
            raise ValueError("Le nom et le prénom doivent comporter au moins 2 caractères.")
        return v.strip()

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        # Public registration must never allow self-assignment of the admin role.
        allowed = ["apprenant", "enseignant"]
        if v.lower() not in allowed:
            raise ValueError("Le rôle doit être soit Apprenant soit Enseignant.")
        return v.lower()

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return validate_password_strength(v)


def validate_password_strength(password: str) -> str:
    if len(password) < 8:
        raise ValueError("Le mot de passe doit contenir au minimum 8 caractères.")
    if not re.search(r"[a-z]", password):
        raise ValueError("Le mot de passe doit contenir au moins une lettre minuscule.")
    if not re.search(r"[A-Z]", password):
        raise ValueError("Le mot de passe doit contenir au moins une lettre majuscule.")
    if not re.search(r"\d", password):
        raise ValueError("Le mot de passe doit contenir au moins un chiffre.")
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>_\-+=\[\]\\/`~]", password):
        raise ValueError("Le mot de passe doit contenir au moins un caractère spécial.")
    return password

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None
    password: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_new_password(cls, value: Optional[str]) -> Optional[str]:
        if value:
            return validate_password_strength(value)
        return value

class UserOut(BaseModel):
    id: int
    first_name: str
    last_name: str
    email: str
    role: str
    bio: Optional[str] = None
    avatar: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut
