"""Test setup: a throwaway SQLite file, a fresh schema per session."""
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

from app.database.base import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    if TEST_DB.exists():
        TEST_DB.unlink()


@pytest.fixture(autouse=True)
def _fresh_schema(_schema):
    """Every test starts from an empty database."""
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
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
