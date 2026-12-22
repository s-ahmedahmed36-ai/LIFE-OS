"""Task prioritisation: an explicit scoring rule, not a black box.

Every task gets a 0-100 score built from four visible parts, and the reasons
travel with the score so the interface can explain itself:

    priority weight   0-40
    deadline urgency  0-40
    already started   0-8
    age (staleness)   0-5
    goal link         0-5

The weights are a product decision. They live here, in one place, so they can
be tuned without touching the UI.
"""
from __future__ import annotations

from datetime import datetime, timezone

PRIORITY_WEIGHT = {"high": 40, "medium": 25, "low": 10}
URGENCY_WEIGHT = {"overdue": 40, "today": 35, "tomorrow": 30, "this_week": 22, "later": 12, "none": 6}


def urgency_bucket(due_at: datetime | None, now: datetime) -> str:
    if due_at is None:
        return "none"
    due = due_at if due_at.tzinfo else due_at.replace(tzinfo=timezone.utc)
    days = (due - now).total_seconds() / 86400
    if days < 0:
        return "overdue"
    if days < 1:
        return "today"
    if days < 2:
        return "tomorrow"
    if days < 8:
        return "this_week"
    return "later"


def score_task(task, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    bucket = urgency_bucket(task.due_at, now)

    parts = {
        "priority": PRIORITY_WEIGHT.get(task.priority, 25),
        "urgency": URGENCY_WEIGHT[bucket],
        "started": 8 if task.status == "in_progress" else 0,
        "age": 0,
        "goal": 5 if task.goal_id else 0,
    }
    created = task.created_at or now
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    if (now - created).days >= 7 and bucket in ("later", "none"):
        parts["age"] = 5

    score = min(100, sum(parts.values()))
    return {
        "task_id": str(task.id),
        "title": task.title,
        "score": score,
        "parts": parts,
        "urgency": bucket,
        "priority": task.priority,
        "due_at": task.due_at.isoformat() if task.due_at else None,
    }


def rank_tasks(tasks, limit: int = 5, now: datetime | None = None) -> list[dict]:
    open_tasks = [t for t in tasks if t.status != "done"]
    scored = [score_task(t, now) for t in open_tasks]
    scored.sort(key=lambda s: (s["score"], s["due_at"] or "9999"), reverse=True)
    return scored[:limit]
