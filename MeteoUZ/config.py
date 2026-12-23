from pathlib import Path
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    BOT_TOKEN: str
    ADMIN_IDS: str = ""
    DATABASE_URL: str = "postgresql+asyncpg://meteouz:meteouz@localhost:5432/meteouz"
    REDIS_URL: str | None = None
    DEFAULT_TIMEZONE: str = "Asia/Tashkent"
    CACHE_TTL_SECONDS: int = 720  # 12 minutes
    HTTP_TIMEOUT_SECONDS: float = 12.0
    LOG_LEVEL: str = "INFO"

    @field_validator("BOT_TOKEN")
    @classmethod
    def validate_bot_token(cls, value: str) -> str:
        value = value.strip()
        if not value or ":" not in value:
            raise ValueError("BOT_TOKEN must be a valid token from @BotFather")
        return value

    @property
    def admin_id_list(self) -> List[int]:
        ids: List[int] = []
        for chunk in self.ADMIN_IDS.split(","):
            chunk = chunk.strip()
            if chunk.isdigit():
                ids.append(int(chunk))
        return ids

    @property
    def locations_file(self) -> Path:
        return BASE_DIR / "data" / "uzbekistan_locations.json"

    @property
    def logs_dir(self) -> Path:
        path = BASE_DIR / "logs"
        path.mkdir(parents=True, exist_ok=True)
        return path


settings = Settings()
