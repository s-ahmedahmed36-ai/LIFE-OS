"""Application settings.

Every value can be overridden with an environment variable of the same name
(or a .env file next to the backend folder). Nothing secret is hard-coded
except the development fallback for JWT_SECRET, which the app refuses to use
in production.
"""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "LIFE OS"
    environment: str = "development"  # "development" or "production"

    # Empty string means "use a local SQLite file", which keeps local
    # development zero-setup. Production sets a Postgres URL.
    database_url: str = ""
    sqlite_path: str = "lifeos.db"

    jwt_secret: str = "dev-only-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    cookie_name: str = "lifeos_session"
    # Cookies are marked Secure only when the app is served over HTTPS.
    cookie_secure: bool = False
    cookie_samesite: str = "lax"

    # Operations only: lets the owner delete a test or demo account on a live
    # database without a SQL console. Empty means the /api/admin routes answer
    # 403 and nothing can be removed that way.
    admin_token: str = ""

    # The assistant's model. Empty means "answer from the template engine",
    # which is grounded in the same snapshot and needs no network. The key is
    # read on the server only and is never sent to the browser.
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Origins allowed to call the API with credentials (the Vite dev server).
    # In production the frontend is served by this same app, so CORS is unused.
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Rate limiting for the login endpoint (simple in-memory counter).
    login_max_attempts: int = 10
    login_window_seconds: int = 300

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def resolved_database_url(self) -> str:
        url = self.database_url.strip()
        if not url:
            return f"sqlite:///{self.sqlite_path}"
        # Hosts often hand out "postgres://"; SQLAlchemy needs the driver name.
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql+psycopg://", 1)
        elif url.startswith("postgresql://") and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg://", 1)
        return url

    @property
    def is_postgres(self) -> bool:
        return self.resolved_database_url.startswith("postgresql")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
