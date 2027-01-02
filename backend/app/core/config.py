from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """All configuration comes from the environment. Secrets never reach the browser."""

    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    environment: str = "development"
    database_url: str = f"sqlite:///{(BACKEND_DIR / 'saksham.db').as_posix()}"

    sarvam_api_key: str = ""
    sarvam_chat_model: str = "sarvam-105b"
    sarvam_review_model: str = "deepseekv4.1-flash-1017"
    sarvam_timeout_seconds: float = 45
    # Credit protection for a public demo.
    sarvam_hourly_calls_per_user: int = 120
    sarvam_daily_calls_total: int = 4000

    # Dubbing costs about 40 rupees a minute for each language, so it has its own small limits.
    voice_notes_per_user_daily: int = 3
    voice_notes_total_daily: int = 15
    research_total_daily: int = 300
    # Sarvam Voice Agents. Create the agent and its key in the dashboard; see docs/SARVAM.md.
    sarvam_voice_api_key: str = ""
    sarvam_voice_org_id: str = ""
    sarvam_voice_workspace_id: str = ""
    sarvam_voice_app_id: str = ""
    voice_talks_total_daily: int = 60

    # Shown in the privacy notice. Indian law asks for a person to contact, so fill these in before real use.
    operator_name: str = ""
    operator_address: str = ""
    grievance_name: str = ""
    grievance_email: str = ""
    # What you chose under Settings, Workspace, Data policy on Sarvam's dashboard. Empty means not chosen.
    sarvam_retention_days: int | None = None

    session_days: int = 14
    max_upload_bytes: int = 5_000_000
    max_json_bytes: int = 256_000
    # Overload protection. Past these, people are asked to wait instead of everything slowing down.
    max_requests_at_once: int = 200
    max_sarvam_calls_at_once: int = 12
    max_jobs_waiting: int = 60
    max_jobs_per_user: int = 5
    # Set it to let Prometheus read /api/metrics in production.
    metrics_token: str = ""
    run_scheduler: bool = True
    scheduler_interval_seconds: float = 20

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def sqlalchemy_url(self) -> str:
        # Neon and Render hand out postgres:// URLs; SQLAlchemy needs the driver name.
        url = self.database_url
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url


@lru_cache
def get_settings() -> Settings:
    return Settings()
