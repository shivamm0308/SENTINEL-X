import os
from typing import List, Union
from pydantic import ConfigDict, field_validator
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    PROJECT_NAME: str = "SENTINEL-X"
    PROJECT_TAGLINE: str = "Intelligent Threat Detection. Explainable Security. Digital Trust."
    API_V1_STR: str = "/api/v1"

    # Security
    SECRET_KEY: str = "sentinel-x-super-secret-key-change-in-production-2026-sha256"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    PASSWORD_RESET_EXPIRE_MINUTES: int = 30

    # Application URLs
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://127.0.0.1:8000"

    @field_validator("FRONTEND_URL", "BACKEND_URL", mode="before")
    @classmethod
    def validate_http_url(cls, v: str) -> str:
        if isinstance(v, str):
            v = v.strip().rstrip("/")
            if not (v.startswith("http://") or v.startswith("https://")):
                raise ValueError("URL must start with http:// or https://")
        return v

    # Google OAuth 2.0 / OpenID Connect
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = ""

    # SMTP Email Settings (for Password Reset)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_FROM_NAME: str = "SENTINEL-X Security"
    SMTP_USE_TLS: bool = True

    # Database (Render/Heroku may provide postgres:// which SQLAlchemy 2.0 rejects)
    DATABASE_URL: str = "sqlite:///./storage/sentinel_x.db"

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, v: str) -> str:
        if isinstance(v, str) and v.startswith("postgres://"):
            return v.replace("postgres://", "postgresql://", 1)
        return v

    # Storage
    STORAGE_DIR: str = "./storage"
    EVIDENCE_DIR: str = "./storage/evidence"
    DATASETS_DIR: str = "./storage/datasets"
    MODELS_DIR: str = "./storage/models"

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "https://frontend-seven-black-64.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("["):
                import json
                return json.loads(v)
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    model_config = ConfigDict(
        case_sensitive=True,
        env_file=".env",
        extra="ignore",
    )


settings = Settings()

os.makedirs(settings.STORAGE_DIR, exist_ok=True)
os.makedirs(settings.EVIDENCE_DIR, exist_ok=True)
os.makedirs(settings.DATASETS_DIR, exist_ok=True)
os.makedirs(settings.MODELS_DIR, exist_ok=True)
