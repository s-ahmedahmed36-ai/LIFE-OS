"""Schema management: Alembic owns the tables, not `create_all`.

Why this file exists: `create_all` is fine for a prototype but it silently
skips changes, so a new column on a live database never appears. Migrations fix
that. Two details make the switch safe:

* a database created before Alembic existed already has the tables but no
  `alembic_version` row, so it is stamped at the first revision and then
  upgraded normally - nothing is dropped, nothing is created twice;
* the upgrade runs once per cold start on a serverless host, which costs a few
  milliseconds because Alembic only reads the version row when it is already
  up to date.
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from app.database.base import engine

BACKEND_DIR = Path(__file__).resolve().parents[2]
FIRST_REVISION = "d76a12500149"


def _config() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    return cfg


def ensure_schema() -> None:
    """Bring the database up to the latest revision."""
    with engine.connect() as conn:
        inspector = inspect(conn)
        has_version = inspector.has_table("alembic_version")
        has_tables = inspector.has_table("users")
    cfg = _config()
    if has_tables and not has_version:
        command.stamp(cfg, FIRST_REVISION)
    command.upgrade(cfg, "head")
