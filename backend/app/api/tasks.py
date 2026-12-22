"""Task CRUD - the Daily Planner."""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Goal, Task, User
from app.schemas import TaskCreate, TaskOut, TaskUpdate
from app.services.progress import recompute_goal_progress

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


@router.get("", response_model=list[TaskOut])
def list_tasks(
    status_filter: str | None = Query(default=None, alias="status"),
    from_date: datetime | None = Query(default=None, alias="from"),
    to_date: datetime | None = Query(default=None, alias="to"),
    goal_id: uuid.UUID | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(Task).where(Task.user_id == user.id)
    if status_filter == "open":
        stmt = stmt.where(Task.status != "done")
    elif status_filter:
        stmt = stmt.where(Task.status == status_filter)
    if from_date:
        stmt = stmt.where(Task.due_at >= from_date)
    if to_date:
        stmt = stmt.where(Task.due_at <= to_date)
    if goal_id:
        stmt = stmt.where(Task.goal_id == goal_id)
    stmt = stmt.order_by(Task.due_at.is_(None), Task.due_at, Task.created_at.desc())
    return list(db.scalars(stmt))


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.goal_id:
        owned_or_404(db, Goal, payload.goal_id, user.id, "Goal")
    task = Task(**payload.model_dump(), user_id=user.id)
    if task.status == "done":
        task.completed_at = datetime.now(timezone.utc)
    db.add(task)
    db.flush()
    if task.goal_id:
        recompute_goal_progress(db.get(Goal, task.goal_id))
    db.commit()
    db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: uuid.UUID, payload: TaskUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    task = owned_or_404(db, Task, task_id, user.id, "Task")
    data = payload.model_dump(exclude_unset=True)
    if "goal_id" in data and data["goal_id"]:
        owned_or_404(db, Goal, data["goal_id"], user.id, "Goal")

    previous_goal = task.goal_id
    for field, value in data.items():
        setattr(task, field, value)

    if data.get("status") == "done" and task.completed_at is None:
        task.completed_at = datetime.now(timezone.utc)
    elif data.get("status") and data["status"] != "done":
        task.completed_at = None

    db.flush()
    for goal_id in {previous_goal, task.goal_id}:
        if goal_id:
            goal = db.get(Goal, goal_id)
            if goal:
                recompute_goal_progress(goal)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    task = owned_or_404(db, Task, task_id, user.id, "Task")
    goal_id = task.goal_id
    db.delete(task)
    db.flush()
    if goal_id:
        goal = db.get(Goal, goal_id)
        if goal:
            recompute_goal_progress(goal)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
