"""Habit statistics: consistency, streaks, best day, and who is slipping."""
from __future__ import annotations

from collections import Counter
from datetime import date, timedelta


def _dates(habit) -> set[date]:
    return {log.log_date for log in habit.logs if log.completed}


def current_streak(dates: set[date], today: date) -> int:
    """Consecutive days up to today. Today not being logged yet does not break it."""
    cursor = today if today in dates else today - timedelta(days=1)
    streak = 0
    while cursor in dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def best_streak(dates: set[date]) -> int:
    if not dates:
        return 0
    ordered = sorted(dates)
    best = run = 1
    for previous, current in zip(ordered, ordered[1:]):
        run = run + 1 if (current - previous).days == 1 else 1
        best = max(best, run)
    return best


def habit_stats(habit, today: date, window_days: int = 30) -> dict:
    dates = _dates(habit)
    start = today - timedelta(days=window_days - 1)
    recent = {d for d in dates if start <= d <= today}

    # A daily habit expects 7 days a week; a weekly one expects its target.
    expected = window_days if habit.frequency == "daily" else round(habit.target_per_week * window_days / 7)
    rate = round(len(recent) / expected * 100, 1) if expected else 0.0

    week_start = today - timedelta(days=today.weekday())
    this_week = len({d for d in dates if d >= week_start})
    weekday_counts = Counter(d.weekday() for d in recent)
    best_day = weekday_counts.most_common(1)[0][0] if weekday_counts else None

    return {
        "habit_id": str(habit.id),
        "name": habit.name,
        "frequency": habit.frequency,
        "target_per_week": habit.target_per_week,
        "color": habit.color,
        "done_today": today in dates,
        "completion_rate_30d": rate,
        "current_streak": current_streak(dates, today),
        "best_streak": best_streak(dates),
        "this_week": this_week,
        "week_target_met": this_week >= habit.target_per_week,
        "best_weekday": best_day,
        "total_logs": len(dates),
    }


def habit_overview(habits, today: date) -> dict:
    active = [h for h in habits if h.is_active]
    stats = [habit_stats(h, today) for h in active]
    if not stats:
        return {"habits": [], "average_rate": None, "done_today": 0, "total_today": 0, "weakest": None}
    weakest = min(stats, key=lambda s: s["completion_rate_30d"])
    return {
        "habits": stats,
        "average_rate": round(sum(s["completion_rate_30d"] for s in stats) / len(stats), 1),
        "done_today": sum(1 for s in stats if s["done_today"]),
        "total_today": len(stats),
        "weakest": weakest["name"],
    }
