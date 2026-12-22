"""Analytics: one snapshot of the user's real numbers.

The dashboard, the analytics page and the assistant all read this, so the
figure on screen and the figure in an answer always match.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai.snapshot import build_snapshot
from app.api.deps import get_current_user
from app.database.base import get_db
from app.models import User

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/overview")
def overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_snapshot(db, user)
