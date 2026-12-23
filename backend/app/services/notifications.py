"""Turn the user's own data into the few things worth telling them.

Nothing here is typed by a person: every item is derived from rows the user
already owns, and every item carries a `dedupe_key` so running this on each
request is safe - one row per fact per day, no duplicates from a reload or a
second tab.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Event, Habit, HabitLog, Notification, Task, User

# The evening is when "not done yet" turns into "missed".
EVENING_HOUR = 18
# How far ahead a deadline starts being worth a notification.
DEADLINE_HORIZON_DAYS = 3


def _aware(moment: datetime) -> datetime:
    return moment if moment.tzinfo else moment.replace(tzinfo=timezone.utc)


def _local_now(user: User) -> datetime:
    try:
        return datetime.now(ZoneInfo(user.timezone or "UTC"))
    except Exception:  # noqa: BLE001 - an unknown zone must not break the feed
        return datetime.now(timezone.utc)


def _t(lang: str, ar: str, en: str) -> str:
    return ar if (lang or "").startswith("ar") else en


def _days_text(lang: str, days: int) -> str:
    if days <= 0:
        return _t(lang, "النهاردة", "today")
    if days == 1:
        return _t(lang, "بكرة", "tomorrow")
    if days == 2:
        return _t(lang, "بعد يومين", "in 2 days")
    return _t(lang, f"بعد {days} أيام", f"in {days} days")


def sync(db: Session, user: User, now: datetime | None = None) -> list[Notification]:
    """Create whatever should exist for this user right now. Returns new rows."""
    local = now or _local_now(user)
    today: date = local.date()
    lang = user.language or "en"
    now_utc = local.astimezone(timezone.utc)

    known = set(db.scalars(select(Notification.dedupe_key).where(Notification.user_id == user.id)).all())
    created: list[Notification] = []

    def add(kind: str, key: str, title: str, body: str, link: str) -> None:
        if key in known:
            return
        row = Notification(
            user_id=user.id, kind=kind, title=title, body=body, link=link, dedupe_key=key
        )
        db.add(row)
        known.add(key)
        created.append(row)

    tasks = db.scalars(select(Task).where(Task.user_id == user.id, Task.status != "done")).all()

    # 1. A habit that today has not marked, once the evening has started.
    habits = db.scalars(select(Habit).where(Habit.user_id == user.id, Habit.is_active.is_(True))).all()
    if habits and local.hour >= EVENING_HOUR:
        logs = db.scalars(
            select(HabitLog).where(
                HabitLog.habit_id.in_([habit.id for habit in habits]),
                HabitLog.log_date == today,
                HabitLog.completed.is_(True),
            )
        ).all()
        marked = {log.habit_id for log in logs}
        for habit in habits:
            if habit.id in marked:
                continue
            add(
                "habit_missed",
                f"habit:{habit.id}:{today}",
                _t(lang, f"عادة فايتة النهاردة: {habit.name}", f"Missed today: {habit.name}"),
                _t(lang, "لسه مااتحسبتش. دوس عليها تتحسب.", "Not marked yet today. Tap it to count it."),
                "/app/habits",
            )

    # 2. A calendar block that ended today and was never ticked.
    # A block that was ticked - even late - raises nothing, because the row is
    # excluded before an item is ever created.
    todays_events = db.scalars(select(Event).where(Event.user_id == user.id)).all()
    for event in todays_events:
        ended = _aware(event.ends_at)
        if ended >= now_utc or ended.date() != today or event.done_at is not None:
            continue
        add(
            "block_missed",
            f"event:{event.id}:{today}",
            _t(lang, f"بلوك فات من غير ما يتعلّم: {event.title}", f"A block passed unticked: {event.title}"),
            _t(lang, "الوقت عدّ ومحصلش عليه علامة إنه اتعمل.", "Its time passed and it was never marked done."),
            "/app/planner",
        )

    # 3. The next deadline, once it is close enough to matter.
    horizon = now_utc + timedelta(days=DEADLINE_HORIZON_DAYS)
    candidates: list[tuple[datetime, str, str]] = []
    for task in tasks:
        if task.due_at:
            due = _aware(task.due_at)
            if now_utc <= due <= horizon:
                candidates.append((due, task.title, "/app/planner"))
    events = db.scalars(
        select(Event).where(Event.user_id == user.id, Event.starts_at >= now_utc, Event.starts_at <= horizon)
    ).all()
    for event in events:
        candidates.append((_aware(event.starts_at), event.title, "/app/planner"))
    if candidates:
        due, title, link = min(candidates, key=lambda item: item[0])
        days = (due.date() - today).days
        add(
            "deadline_soon",
            f"deadline:{due.date()}:{title[:60]}",
            _t(lang, f"{title} — {_days_text(lang, days)}", f"{title} — {_days_text(lang, days)}"),
            _t(lang, "ده أقرب استحقاق في حسابك.", "This is the nearest deadline on your account."),
            link,
        )

    # 4. The weekly review, on Friday.
    if local.weekday() == 4:
        add(
            "weekly_review",
            f"review:{today}",
            _t(lang, "المراجعة الأسبوعية مستنية", "Your weekly review is due"),
            _t(lang, "شوف الأسبوع اللي فات وإيه اللي اتأجل.", "Look at the week that passed and what slipped."),
            "/app/planner",
        )

    if created:
        db.commit()
        for row in created:
            db.refresh(row)
    return created
