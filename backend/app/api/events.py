"""Appointments - the calendar half of the Daily Planner.

Everything here is scoped to the signed-in user: a row is only ever fetched
through `owned_or_404`, and every list query filters on `user_id`, so one
account can never read or change another account's calendar.
"""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Event, Notification, Task, User
from app.schemas import EventCreate, EventOut, EventUpdate

router = APIRouter(prefix="/api/events", tags=["events"])


def upcoming_threshold(now: datetime | None = None) -> datetime:
    """The cut-off for "upcoming": always a timezone-aware UTC moment.

    Event times are stored timezone-aware. Comparing them against a naive
    datetime makes Postgres read that value in the server's own zone, which
    shifts the window by the server's offset and can hide an appointment that
    is about to start. One helper, always aware, removes the ambiguity and
    gives the tests something exact to check.
    """
    moment = now or datetime.now(timezone.utc)
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc)


def _retire_block_notifications(db: Session, event: Event) -> None:
    """A block that has just been ticked should not keep telling the user it was missed."""
    key_prefix = f"event:{event.id}:"
    rows = db.scalars(
        select(Notification).where(
            Notification.user_id == event.user_id,
            Notification.kind == "block_missed",
            Notification.dedupe_key.like(key_prefix + "%"),
        )
    ).all()
    for row in rows:
        db.delete(row)


@router.get("", response_model=list[EventOut])
def list_events(
    from_date: datetime | None = Query(default=None, alias="from"),
    to_date: datetime | None = Query(default=None, alias="to"),
    upcoming: int | None = Query(default=None, ge=1, le=50),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """A window of the calendar, or the next few appointments on their own.

    `upcoming=N` is what the dashboard uses: it asks for the next N appointments
    from now and does not care about the window.
    """
    stmt = select(Event).where(Event.user_id == user.id)
    if upcoming is not None:
        stmt = stmt.where(Event.ends_at >= upcoming_threshold())
    else:
        if from_date:
            stmt = stmt.where(Event.ends_at >= from_date)
        if to_date:
            stmt = stmt.where(Event.starts_at <= to_date)
    stmt = stmt.order_by(Event.starts_at)
    if upcoming is not None:
        stmt = stmt.limit(upcoming)
    return list(db.scalars(stmt))


@router.post("", response_model=EventOut, status_code=status.HTTP_201_CREATED)
def create_event(payload: EventCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.task_id:
        owned_or_404(db, Task, payload.task_id, user.id, "Task")
    event = Event(**payload.model_dump(), user_id=user.id)
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.patch("/{event_id}", response_model=EventOut)
def update_event(
    event_id: uuid.UUID, payload: EventUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    event = owned_or_404(db, Event, event_id, user.id, "Appointment")
    data = payload.model_dump(exclude_unset=True)
    if data.get("task_id"):
        owned_or_404(db, Task, data["task_id"], user.id, "Task")

    # Ticking a block is not a column edit: it sets done_at, and it retires the
    # "you missed this" notification if one was already raised for today.
    done = data.pop("done", None)
    if done is not None:
        event.done_at = datetime.now(timezone.utc) if done else None
        if done:
            _retire_block_notifications(db, event)

    for field, value in data.items():
        setattr(event, field, value)
    if event.ends_at < event.starts_at:
        event.ends_at = event.starts_at
    db.commit()
    db.refresh(event)
    return event


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    event = owned_or_404(db, Event, event_id, user.id, "Appointment")
    db.delete(event)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
