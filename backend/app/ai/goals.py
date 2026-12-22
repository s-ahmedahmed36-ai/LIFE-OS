"""Goal pacing: is the current pace going to make the deadline or not?"""
from __future__ import annotations

from datetime import date


def goal_stats(goal, today: date) -> dict:
    created = goal.created_at.date() if goal.created_at else today
    elapsed = max((today - created).days, 1)
    remaining = (goal.target_date - today).days if goal.target_date else None

    per_week = goal.progress / elapsed * 7  # percentage points per week so far
    projected = None
    on_track = None
    if remaining is not None and remaining > 0 and per_week > 0:
        weeks_needed = (100 - goal.progress) / per_week
        projected_days = int(weeks_needed * 7)
        projected = today.toordinal() + projected_days
        on_track = projected_days <= remaining
    elif goal.progress >= 100:
        on_track = True

    return {
        "goal_id": str(goal.id),
        "title": goal.title,
        "progress": goal.progress,
        "status": goal.status,
        "target_date": goal.target_date.isoformat() if goal.target_date else None,
        "days_left": remaining,
        "pace_per_week": round(per_week, 1),
        "projected_finish": date.fromordinal(projected).isoformat() if projected else None,
        "on_track": on_track,
        "milestones_done": sum(1 for m in goal.milestones if m.is_done),
        "milestones_total": len(goal.milestones),
    }
