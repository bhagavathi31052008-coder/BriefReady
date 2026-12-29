from pathlib import Path

from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "BriefReady"
    cors_origins: list[str] = ["http://localhost:5173"]
    llm_api_key: str = ""
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai"
    llm_model: str = "gemini-3.5-flash-lite"
    llm_timeout: float = 30.0
    database_path: str = str(Path(__file__).resolve().parents[2] / "briefready.db")

    model_config = {"env_file": ".env"}


settings = Settings()
