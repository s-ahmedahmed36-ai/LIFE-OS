"""Test setup: a throwaway SQLite file, built by the real migrations.

The schema is not created with `create_all` here. Each test drops every table,
including Alembic's own version table, and replays the migrations from the
first revision. That way the tests prove the migrations work, and a model change
that was never turned into a migration fails here instead of in production.
"""
import os
import sys
from pathlib import Path

import pytest

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB = BACKEND_DIR / "test_lifeos.db"
if TEST_DB.exists():
    TEST_DB.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"
os.environ["JWT_SECRET"] = "test-secret"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.database.base import Base, engine  # noqa: E402
from app.database.migrations import ensure_schema  # noqa: E402
from app.main import app  # noqa: E402


def _drop_everything() -> None:
    """Empty the database the way a fresh one would look."""
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="session", autouse=True)
def _schema():
    _drop_everything()
    ensure_schema()
    yield
    _drop_everything()
    if TEST_DB.exists():
        TEST_DB.unlink()


@pytest.fixture(autouse=True)
def _fresh_schema(_schema):
    """Every test starts from an empty database built by the migrations."""
    _drop_everything()
    ensure_schema()
    yield


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def auth_client(client):
    """A signed-in client. The session lives in a cookie, exactly like the browser."""
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ahmed Gamaa",
            "email": "ahmed@example.com",
            "password": "testpass123",
            "language": "en",
            "timezone": "Africa/Cairo",
            "currency": "EGP",
        },
    )
    assert res.status_code == 201, res.text
    return client
