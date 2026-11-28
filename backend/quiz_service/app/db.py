from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from .config import settings
from .models import Base

_url = settings.database_url_override or settings.database_url
engine = create_engine(_url, pool_pre_ping=True, **({"connect_args": {"check_same_thread": False}} if _url.startswith("sqlite") else {}))
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def init_db():
    Base.metadata.create_all(engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
