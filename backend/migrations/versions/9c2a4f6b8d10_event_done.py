"""events: a tick for a calendar block

Revision ID: 9c2a4f6b8d10
Revises: 8b1f0c2d4e77
Create Date: 2026-12-23 13:45:00
"""
import sqlalchemy as sa
from alembic import op

revision = "9c2a4f6b8d10"
down_revision = "8b1f0c2d4e77"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("events") as batch:
        batch.add_column(sa.Column("done_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("events") as batch:
        batch.drop_column("done_at")
