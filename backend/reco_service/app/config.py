from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    postgres_user: str = "learntea"
    postgres_password: str = ""
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    jwt_secret: str = "dev-secret"
    internal_token: str = ""
    sqlite_dir: str = "" 
    db_url_override: str = ""
    collab_min_enrollments: int = 20  # filtrage collaboratif activé seulement avec assez de données

    def url_for(self, db: str) -> str:
        if self.db_url_override:
            return self.db_url_override
        if self.sqlite_dir:
            return f"sqlite:///{Path(self.sqlite_dir).resolve().as_posix()}/{db}.sqlite3"
        return f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}@{self.postgres_host}:{self.postgres_port}/{db}"


settings = Settings()
