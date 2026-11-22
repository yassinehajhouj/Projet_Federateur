import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOAD_DIR = BASE_DIR / "app" / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

class Settings:
    PROJECT_NAME: str = "LearnTAE - Plateforme d'apprentissage adaptatif"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "super-secret-learntae-jwt-key-2026-adaptative-ai-production")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/learntae.db")
    
    # Ollama Local AI
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    OLLAMA_DEFAULT_MODEL: str = os.getenv("OLLAMA_DEFAULT_MODEL", "qwen2.5:0.5b")
    OLLAMA_REASONING_MODEL: str = os.getenv("OLLAMA_REASONING_MODEL", "qwen3:4b")
    OLLAMA_EMBED_MODEL: str = os.getenv("OLLAMA_EMBED_MODEL", "all-minilm")
    
    # Uploads
    UPLOAD_PATH: Path = UPLOAD_DIR

settings = Settings()
