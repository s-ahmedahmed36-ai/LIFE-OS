"""Habit tracker: habits and their daily logs."""
import uuid
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Habit, HabitLog, User
from app.schemas import HabitCreate, HabitLogIn, HabitOut, HabitUpdate

router = APIRouter(prefix="/api/habits", tags=["habits"])


@router.get("", response_model=list[HabitOut])
def list_habits(
    days: int = Query(default=60, ge=7, le=365),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    since = date.today() - timedelta(days=days)
    habits = db.scalars(
        select(Habit)
        .where(Habit.user_id == user.id)
        .options(selectinload(Habit.logs))
        .order_by(Habit.created_at)
    ).all()
    out = []
    for habit in habits:
        habit.logs = [log for log in habit.logs if log.log_date >= since]
        out.append(habit)
    return out


@router.post("", response_model=HabitOut, status_code=status.HTTP_201_CREATED)
def create_habit(payload: HabitCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    habit = Habit(**payload.model_dump(), user_id=user.id)
    db.add(habit)
    db.commit()
    db.refresh(habit)
    return habit


@router.patch("/{habit_id}", response_model=HabitOut)
def update_habit(
    habit_id: uuid.UUID, payload: HabitUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    habit = owned_or_404(db, Habit, habit_id, user.id, "Habit")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(habit, field, value)
    db.commit()
    db.refresh(habit)
    return habit


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(habit_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    habit = owned_or_404(db, Habit, habit_id, user.id, "Habit")
    db.delete(habit)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{habit_id}/logs", response_model=HabitOut)
def set_log(
    habit_id: uuid.UUID, payload: HabitLogIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Tick or untick one day. Sending the same day twice updates it, never duplicates it."""
    habit = owned_or_404(db, Habit, habit_id, user.id, "Habit")
    if payload.log_date > date.today() + timedelta(days=1):
        raise HTTPException(status_code=422, detail="Cannot log a future day")

    existing = db.scalar(
        select(HabitLog).where(HabitLog.habit_id == habit.id, HabitLog.log_date == payload.log_date)
    )
    if existing:
        existing.completed = payload.completed
    else:
        db.add(HabitLog(habit_id=habit.id, log_date=payload.log_date, completed=payload.completed))
    db.commit()
    db.refresh(habit)
    return habit
