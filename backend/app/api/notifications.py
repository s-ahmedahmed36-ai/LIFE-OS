"""The notification feed.

Items are generated from the user's own data when the feed is read, then stored,
so they survive a reload and follow the account. Reading the feed never creates
a duplicate: generation is keyed per fact per day.
"""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Notification, User
from app.schemas import NotificationFeed, NotificationOut
from app.services.notifications import sync

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=NotificationFeed)
def feed(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sync(db, user)
    rows = db.scalars(
        select(Notification)
        .where(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
    ).all()
    unread = db.scalar(
        select(func.count())
        .select_from(Notification)
        .where(Notification.user_id == user.id, Notification.read_at.is_(None))
    )
    return NotificationFeed(items=rows, unread=unread or 0)


@router.post("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(
        select(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None))
    ).all()
    for row in rows:
        row.read_at = datetime.now(timezone.utc)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    row = owned_or_404(db, Notification, notification_id, user.id, "Notification")
    if row.read_at is None:
        row.read_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(row)
    return row
