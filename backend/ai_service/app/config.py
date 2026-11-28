from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: str = "dev-secret"
    internal_token: str = ""
    # Modèles cloud : "openai" (toute API compatible OpenAI : OpenAI, Groq, OpenRouter, Together, Mistral, Gemini…) ou "anthropic".
    llm_provider: str = "openai"
    llm_base_url: str = "https://api.openai.com/v1"
    llm_api_key: str = ""
    llm_model: str = "gpt-4o-mini"
    anthropic_api_key: str = ""
    # Embeddings : API compatible OpenAI (/embeddings). Par défaut, mêmes URL/clé que le LLM.
    embedding_base_url: str = ""
    embedding_api_key: str = ""
    embedding_model: str = "text-embedding-3-small"
    learning_url: str = "http://localhost:8002"
    data_dir: str = "./data"  # SQLite : conversations + vecteurs


settings = Settings()


def collection_name(course_id: int) -> str:
    """Un espace de vecteurs par cours : garantit l'isolation du RAG entre cours."""
    return f"course_{course_id}"
