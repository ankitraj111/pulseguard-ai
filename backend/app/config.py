"""Backend configuration loaded from environment variables."""

from __future__ import annotations

from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "PulseGuard AI"
    APP_VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"

    # Real-time feature store
    REDIS_URL: str = "redis://localhost:6379/0"
    REDIS_TIMEOUT_MS: int = 200
    VELOCITY_WINDOW_SECONDS: int = 300

    # Persistent audit DB (defaults to local SQLite; supports PostgreSQL DSN)
    AUDIT_DB_PATH: str = str(BACKEND_DIR / "data" / "audit.db")

    # ML & Cost-Aware Gatekeeper
    MODEL_PATH: str = str(PROJECT_ROOT / "ml_pipeline" / "artifacts" / "model.joblib")
    RISK_GATEKEEPER_THRESHOLD: int = 75

    # RAG & LLM Copilot
    POLICIES_DIR: str = str(BACKEND_DIR / "policies")
    CHROMA_PERSIST_DIR: str = str(BACKEND_DIR / "data" / "chroma")
    LLM_PROVIDER: str = "auto"  # auto | openai | groq | ollama | local
    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    LLM_MODEL: str = "llama-3.3-70b-versatile"
    LLM_TIMEOUT_SECONDS: float = 8.0

    # CORS
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000,*"


settings = Settings()
