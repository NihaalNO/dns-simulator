from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: str = "development"
    host: str = "0.0.0.0"
    port: int = 8000
    cors_origins: str = (
        "https://dns-simulator-iota.vercel.app,http://localhost:5173,http://127.0.0.1:5173"
    )
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    default_dns_resolver: str = "8.8.8.8"
    dns_timeout_seconds: float = 5.0

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        required = [
            "https://dns-simulator-iota.vercel.app",
            "http://localhost:5173",
        ]
        configured = [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip() and origin.strip() != "*"
        ]
        merged: List[str] = []
        for origin in [*required, *configured]:
            if origin not in merged:
                merged.append(origin)
        return merged


@lru_cache
def get_settings() -> Settings:
    return Settings()
