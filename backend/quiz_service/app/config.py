from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    postgres_user: str = "learntea"
    postgres_password: str = ""
    postgres_host: str = "localhost"
    postgres_port: int = 5432
    postgres_db: str = "learntea_quiz"
    jwt_secret: str = "dev-secret"
    internal_token: str = ""
    ai_url: str = "http://ai:8003"
    learning_url: str = "http://learning:8002"
    database_url_override: str = ""  # tests : sqlite
    sqlite_dir: str = "" 

    @property
    def database_url(self) -> str:
        if self.sqlite_dir:
            return f"sqlite:///{Path(self.sqlite_dir).resolve().as_posix()}/learntea_quiz.sqlite3"
        return (
            f"postgresql+psycopg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )


settings = Settings()
