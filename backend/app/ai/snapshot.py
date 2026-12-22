"""One function that assembles the user's real numbers.

The dashboard, the analytics page and the assistant all read from this same
snapshot, so the number on the screen and the number in the assistant's answer
can never disagree.
"""
from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.ai import finance as fin
from app.ai.goals import goal_stats
from app.ai.habits import habit_overview
from app.ai.tasks import rank_tasks
from app.models import Budget, Goal, Habit, Task, Transaction, User


def user_today(user: User) -> date:
    try:
        tz = ZoneInfo(user.timezone)
    except Exception:
        tz = ZoneInfo("Africa/Cairo")
    return datetime.now(tz).date()


def _day_bounds(day: date, tz_name: str) -> tuple[datetime, datetime]:
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo("Africa/Cairo")
    start = datetime.combine(day, time.min, tzinfo=tz)
    return start, start + timedelta(days=1)


def build_snapshot(db: Session, user: User, today: date | None = None) -> dict:
    today = today or user_today(user)
    start, end = _day_bounds(today, user.timezone)
    week_start, _ = _day_bounds(today - timedelta(days=6), user.timezone)

    tasks = list(db.scalars(select(Task).where(Task.user_id == user.id)))
    transactions = list(
        db.scalars(
            select(Transaction)
            .where(Transaction.user_id == user.id)
            .where(Transaction.transaction_date >= today - timedelta(days=400))
        )
    )
    budgets = list(db.scalars(select(Budget).where(Budget.user_id == user.id)))
    habits = list(
        db.scalars(select(Habit).where(Habit.user_id == user.id).options(selectinload(Habit.logs)))
    )
    goals = list(
        db.scalars(
            select(Goal)
            .where(Goal.user_id == user.id)
            .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
        )
    )

    open_tasks = [t for t in tasks if t.status != "done"]
    overdue = [t for t in open_tasks if t.due_at and _as_aware(t.due_at) < start]
    due_today = [t for t in open_tasks if t.due_at and start <= _as_aware(t.due_at) < end]
    due_week = [t for t in open_tasks if t.due_at and start <= _as_aware(t.due_at) < start + timedelta(days=7)]
    done_today = [t for t in tasks if t.completed_at and start <= _as_aware(t.completed_at) < end]
    done_week = [t for t in tasks if t.completed_at and _as_aware(t.completed_at) >= week_start]
    created_week = [t for t in tasks if _as_aware(t.created_at) >= week_start]

    completion_7d = round(len(done_week) / len(created_week) * 100, 1) if created_week else None

    month = fin.month_key(today)
    series = fin.monthly_series(transactions, today, 6)
    this_month = next((s for s in series if s["month"] == month), {"income": 0, "expense": 0, "net": 0})
    budgets_rows = fin.budget_status(budgets, transactions, today)

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "today": today.isoformat(),
        "weekday": today.weekday(),
        "user": {
            "full_name": user.full_name,
            "currency": user.currency,
            "language": user.language,
            "timezone": user.timezone,
        },
        "tasks": {
            "open": len(open_tasks),
            "overdue": len(overdue),
            "due_today": len(due_today),
            "due_this_week": len(due_week),
            "done_today": len(done_today),
            "done_this_week": len(done_week),
            "completion_rate_7d": completion_7d,
            "high_priority_open": sum(1 for t in open_tasks if t.priority == "high"),
            "ranked": rank_tasks(tasks, limit=5),
            "today_titles": [t.title for t in due_today][:6],
            "overdue_titles": [t.title for t in overdue][:6],
        },
        "finance": {
            "month": month,
            "month_income": this_month["income"],
            "month_expense": this_month["expense"],
            "month_net": this_month["net"],
            "series": series,
            "categories": fin.category_breakdown(transactions, month),
            "movers": fin.category_movers(transactions, today)[:4],
            "budgets": budgets_rows,
            "forecast": fin.forecast_next_month(series),
            "anomalies": fin.spending_anomalies(transactions, today),
        },
        "habits": habit_overview(habits, today),
        "goals": [goal_stats(g, today) for g in goals],
    }


def _as_aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
