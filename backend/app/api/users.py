"""Profile, password, data export and account deletion.

Deletion is real: the user row goes, and every task, transaction, habit, goal,
budget and conversation goes with it through ON DELETE CASCADE.
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.config import settings
from app.database.base import get_db
from app.models import AIConversation, Budget, Goal, Habit, Task, Transaction, User
from app.schemas import DeleteAccountRequest, PasswordChange, UserOut, UserUpdate
from app.services.security import hash_password, verify_password

router = APIRouter(prefix="/api/users", tags=["users"])


@router.patch("/me", response_model=UserOut)
def update_me(payload: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = payload.model_dump(exclude_unset=True)
    if "currency" in data and data["currency"]:
        data["currency"] = data["currency"].upper()
    for field, value in data.items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    return user


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: PasswordChange, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is wrong")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/export")
def export_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Everything the account holds, as one JSON file. The user owns their data."""
    tasks = db.scalars(select(Task).where(Task.user_id == user.id)).all()
    txs = db.scalars(select(Transaction).where(Transaction.user_id == user.id)).all()
    habits = db.scalars(select(Habit).where(Habit.user_id == user.id)).all()
    goals = db.scalars(select(Goal).where(Goal.user_id == user.id)).all()
    budgets = db.scalars(select(Budget).where(Budget.user_id == user.id)).all()
    convos = db.scalars(select(AIConversation).where(AIConversation.user_id == user.id)).all()

    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "profile": {
            "full_name": user.full_name,
            "email": user.email,
            "language": user.language,
            "timezone": user.timezone,
            "currency": user.currency,
            "created_at": user.created_at.isoformat(),
        },
        "tasks": [
            {
                "title": t.title,
                "description": t.description,
                "priority": t.priority,
                "status": t.status,
                "category": t.category,
                "due_at": t.due_at.isoformat() if t.due_at else None,
                "created_at": t.created_at.isoformat(),
            }
            for t in tasks
        ],
        "transactions": [
            {
                "type": t.type,
                "category": t.category,
                "amount": str(t.amount),
                "currency": t.currency,
                "date": t.transaction_date.isoformat(),
                "description": t.description,
            }
            for t in txs
        ],
        "budgets": [
            {"category": b.category, "limit": str(b.limit_amount), "period": b.period} for b in budgets
        ],
        "habits": [
            {
                "name": h.name,
                "frequency": h.frequency,
                "target_per_week": h.target_per_week,
                "is_active": h.is_active,
                "logs": [{"date": log.log_date.isoformat(), "completed": log.completed} for log in h.logs],
            }
            for h in habits
        ],
        "goals": [
            {
                "title": g.title,
                "description": g.description,
                "target_date": g.target_date.isoformat() if g.target_date else None,
                "progress": g.progress,
                "status": g.status,
                "milestones": [
                    {"title": m.title, "due_date": m.due_date.isoformat() if m.due_date else None, "done": m.is_done}
                    for m in g.milestones
                ],
            }
            for g in goals
        ],
        "ai_conversations": [
            {"title": c.title, "messages": [{"role": m.role, "content": m.content} for m in c.messages]}
            for c in convos
        ],
    }


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
def delete_me(
    payload: DeleteAccountRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password is wrong")
    db.delete(user)
    db.commit()
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(settings.cookie_name, path="/")
    return response
