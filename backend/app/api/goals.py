"""Goals and their milestones."""
import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, owned_or_404
from app.database.base import get_db
from app.models import Goal, GoalMilestone, User
from app.schemas import GoalCreate, GoalOut, GoalUpdate, MilestoneIn, MilestoneOut, MilestoneUpdate
from app.services.progress import recompute_goal_progress

router = APIRouter(prefix="/api/goals", tags=["goals"])


def _shape(goal: Goal) -> GoalOut:
    tasks = goal.tasks or []
    return GoalOut(
        id=goal.id,
        title=goal.title,
        description=goal.description,
        target_date=goal.target_date,
        progress=goal.progress,
        status=goal.status,
        created_at=goal.created_at,
        milestones=[MilestoneOut.model_validate(m) for m in goal.milestones],
        task_count=len(tasks),
        tasks_done=sum(1 for t in tasks if t.status == "done"),
    )


def _load(db: Session, goal_id: uuid.UUID, user_id: uuid.UUID) -> Goal:
    goal = db.scalar(
        select(Goal)
        .where(Goal.id == goal_id, Goal.user_id == user_id)
        .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
    )
    if goal is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Goal not found")
    return goal


@router.get("", response_model=list[GoalOut])
def list_goals(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goals = db.scalars(
        select(Goal)
        .where(Goal.user_id == user.id)
        .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
        .order_by(Goal.created_at.desc())
    ).all()
    return [_shape(g) for g in goals]


@router.post("", response_model=GoalOut, status_code=status.HTTP_201_CREATED)
def create_goal(payload: GoalCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = Goal(**payload.model_dump(), user_id=user.id, progress=0)
    db.add(goal)
    db.commit()
    return _shape(_load(db, goal.id, user.id))


@router.patch("/{goal_id}", response_model=GoalOut)
def update_goal(
    goal_id: uuid.UUID, payload: GoalUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    goal = _load(db, goal_id, user.id)
    data = payload.model_dump(exclude_unset=True)
    manual_progress = data.pop("progress", None)
    for field, value in data.items():
        setattr(goal, field, value)
    # Progress is derived from milestones or tasks; a typed value only applies
    # when the goal has neither.
    derived = recompute_goal_progress(goal)
    if manual_progress is not None and not goal.milestones and not (goal.tasks or []):
        goal.progress = manual_progress
        derived = manual_progress
    if goal.progress >= 100 and goal.status == "active":
        goal.status = "completed"
    db.commit()
    return _shape(_load(db, goal_id, user.id))


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(goal_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = owned_or_404(db, Goal, goal_id, user.id, "Goal")
    db.delete(goal)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{goal_id}/milestones", response_model=GoalOut, status_code=status.HTTP_201_CREATED)
def add_milestone(
    goal_id: uuid.UUID, payload: MilestoneIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    goal = _load(db, goal_id, user.id)
    position = payload.position or len(goal.milestones)
    db.add(GoalMilestone(goal_id=goal.id, title=payload.title, due_date=payload.due_date, position=position))
    db.flush()
    db.refresh(goal)
    recompute_goal_progress(goal)
    db.commit()
    return _shape(_load(db, goal_id, user.id))


@router.patch("/{goal_id}/milestones/{milestone_id}", response_model=GoalOut)
def update_milestone(
    goal_id: uuid.UUID,
    milestone_id: uuid.UUID,
    payload: MilestoneUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    goal = _load(db, goal_id, user.id)
    milestone = next((m for m in goal.milestones if m.id == milestone_id), None)
    if milestone is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Milestone not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(milestone, field, value)
    db.flush()
    db.refresh(goal)
    recompute_goal_progress(goal)
    db.commit()
    return _shape(_load(db, goal_id, user.id))


@router.delete("/{goal_id}/milestones/{milestone_id}", response_model=GoalOut)
def delete_milestone(
    goal_id: uuid.UUID, milestone_id: uuid.UUID, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    goal = _load(db, goal_id, user.id)
    milestone = next((m for m in goal.milestones if m.id == milestone_id), None)
    if milestone is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Milestone not found")
    db.delete(milestone)
    db.flush()
    db.refresh(goal)
    recompute_goal_progress(goal)
    db.commit()
    return _shape(_load(db, goal_id, user.id))
