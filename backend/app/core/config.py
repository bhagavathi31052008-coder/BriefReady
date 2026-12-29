from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "BriefReady"
    cors_origins: list[str] = ["http://localhost:5173"]
    llm_api_key: str = ""
    llm_base_url: str = "https://generativelanguage.googleapis.com/v1beta/openai"
    llm_model: str = "gemini-2.5-flash"
    llm_timeout: float = 30.0

    model_config = {"env_file": ".env"}


settings = Settings()
