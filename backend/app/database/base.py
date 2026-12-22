"""Database engine, session factory and the declarative base."""
import os
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.pool import NullPool
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

_url = settings.resolved_database_url

# Serverless hosts run every invocation in its own process, so a process-wide
# pool would only pin connections per lambda. NullPool opens one connection per
# request and closes it at the end.
_serverless = bool(os.environ.get("VERCEL") or os.environ.get("SERVERLESS"))

if settings.is_postgres and _serverless:
    engine = create_engine(_url, pool_pre_ping=True, poolclass=NullPool)
elif settings.is_postgres:
    engine = create_engine(_url, pool_pre_ping=True, pool_size=5, max_overflow=5)
else:
    engine = create_engine(_url, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_connection, _record):  # pragma: no cover - driver hook
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db() -> Iterator[Session]:
    """FastAPI dependency: one session per request, always closed."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
