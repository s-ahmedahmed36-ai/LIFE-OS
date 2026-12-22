"""Sample data, so a new account (and a demo video) is not an empty screen.

Everything it writes belongs to the signed-in user and can be removed again
with one call. The interface labels it as sample data until the user clears it.
"""
import random
import secrets
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.api.auth import _set_session_cookie
from app.api.deps import get_current_user
from app.database.base import get_db
from app.services.security import hash_password
from app.models import (
    AIConversation,
    Event,
    Budget,
    Goal,
    GoalMilestone,
    Habit,
    HabitLog,
    Task,
    Transaction,
    User,
)

router = APIRouter(prefix="/api/demo", tags=["demo"])

# Roughly how many times a month each kind of spending happens, and the range
# one of those costs. Rent is once, and fixed.
EXPENSE_PATTERN = {
    "food": (6, 60, 400),
    "transport": (4, 20, 150),
    "study": (1, 100, 900),
    "subscriptions": (1, 50, 250),
    "health": (1, 100, 600),
    "fun": (2, 50, 350),
}
FIXED_RENT = Decimal("2500.00")


# Demo content exists in both interface languages, so the Arabic view is Arabic
# all the way through and does not look half-finished.
CONTENT = {
    "en": {
        "goals": [
            ("Ship LIFE OS v1", "A real, live product: accounts, planner, finance, habits, goals, analytics, assistant."),
            ("Run 5 km without stopping", "Three runs a week, building distance slowly."),
        ],
        "milestones": {
            "Ship LIFE OS v1": ["Database schema and auth", "Planner and finance screens", "Habits and goals", "Analytics and assistant", "Deploy and record demo"],
            "Run 5 km without stopping": ["Run 1 km", "Run 3 km", "Run 5 km"],
        },
        "tasks": [
            ("Finish the habits screen", "high", "in_progress", "study", 1, 120, 0),
            ("Wire the analytics endpoint", "high", "todo", "study", 2, 180, 0),
            ("Review SQL joins for the interview", "medium", "todo", "study", 3, 60, None),
            ("Pay the internet bill", "high", "todo", "bills", 0, 15, None),
            ("Gym session", "medium", "todo", "health", 1, 60, 1),
            ("Read 20 pages", "low", "todo", "study", 4, 30, None),
            ("Call the landlord about the tap", "medium", "todo", "home", -1, 20, None),
            ("Write the README", "medium", "todo", "study", 6, 90, 0),
            ("Buy groceries", "low", "done", "food", -2, 45, None),
            ("Set up the Postgres instance", "high", "done", "study", -3, 60, 0),
            ("Sketch the dashboard layout", "medium", "done", "study", -5, 60, 0),
            ("Send the scholarship form", "high", "done", "study", -6, 30, None),
        ],
        "habits": [
            ("Read 20 pages", "daily", 7, "green", 0.82),
            ("Walk 30 minutes", "daily", 7, "blue", 0.9),
            ("No phone after midnight", "daily", 7, "amber", 0.55),
            ("Deep work 2 hours", "weekly", 5, "violet", 0.65),
        ],
        "events": [
            ("Study group - databases", 1, 18, 90, "Library, 3rd floor"),
            ("Dentist", 2, 11, 45, "Dr. Nadia, Mohandessin"),
            ("Call with the scholarship office", 4, 15, 30, None),
            ("Football with the lads", 6, 20, 120, "Nasr Club pitch"),
            ("Interview practice", 0, 21, 60, None),
        ],
        "rent": "Rent",
        "income": "Monthly income",
    },
    "ar": {
        "goals": [
            ("أطلق LIFE OS", "منتج حقيقي شغال: حسابات، مهام، مصاريف، عادات، أهداف، تحليلات، ومساعد."),
            ("اجري ٥ كم من غير توقف", "تلات جريات في الأسبوع، والمسافة تزيد بالتدريج."),
        ],
        "milestones": {
            "أطلق LIFE OS": ["قاعدة البيانات وتسجيل الدخول", "شاشات المهام والمصاريف", "العادات والأهداف", "التحليلات والمساعد", "النشر وتسجيل الديمو"],
            "اجري ٥ كم من غير توقف": ["اجري ١ كم", "اجري ٣ كم", "اجري ٥ كم"],
        },
        "tasks": [
            ("أخلّص شاشة العادات", "high", "in_progress", "study", 1, 120, 0),
            ("أوصّل endpoint التحليلات", "high", "todo", "study", 2, 180, 0),
            ("أراجع SQL joins للمقابلة", "medium", "todo", "study", 3, 60, None),
            ("أدفع فاتورة النت", "high", "todo", "bills", 0, 15, None),
            ("حصة الجيم", "medium", "todo", "health", 1, 60, 1),
            ("أقرأ ٢٠ صفحة", "low", "todo", "study", 4, 30, None),
            ("أكلم صاحب الشقة عن الحنفية", "medium", "todo", "home", -1, 20, None),
            ("أكتب الـREADME", "medium", "todo", "study", 6, 90, 0),
            ("أشتري مشتريات الأسبوع", "low", "done", "food", -2, 45, None),
            ("أظبط قاعدة بيانات Postgres", "high", "done", "study", -3, 60, 0),
            ("أرسم تصميم الداشبورد", "medium", "done", "study", -5, 60, 0),
            ("أبعت استمارة المنحة", "high", "done", "study", -6, 30, None),
        ],
        "habits": [
            ("أقرأ ٢٠ صفحة", "daily", 7, "green", 0.82),
            ("أمشي ٣٠ دقيقة", "daily", 7, "blue", 0.9),
            ("مفيش موبايل بعد نص الليل", "daily", 7, "amber", 0.55),
            ("شغل مركّز ساعتين", "weekly", 5, "violet", 0.65),
        ],
        "events": [
            ("جروب المذاكرة - قواعد البيانات", 1, 18, 90, "المكتبة، الدور التالت"),
            ("دكتور الأسنان", 2, 11, 45, "د. نادية، المهندسين"),
            ("مكالمة مكتب المنح", 4, 15, 30, None),
            ("كورة مع الشباب", 6, 20, 120, "ملعب نادي النصر"),
            ("تمرين انترفيو", 0, 21, 60, None),
        ],
        "rent": "الإيجار",
        "income": "الدخل الشهري",
    },
}


@router.post("/session", status_code=status.HTTP_201_CREATED)
def demo_session(response: Response, lang: str = "en", db: Session = Depends(get_db)):
    """Sign a visitor straight into a fresh, seeded demo account.

    The point is the LinkedIn link: most people who click will not fill in a
    sign-up form, so this gives them a real account with real data in one tap.
    Each call creates its own throwaway account, so two visitors never share
    rows, and it is labelled as demo data in the interface.
    """
    user = User(
        full_name="زائر تجريبي" if lang == "ar" else "Demo Visitor",
        email=f"demo.{secrets.token_hex(6)}@lifeos.demo",
        password_hash=hash_password(secrets.token_urlsafe(24)),
        language="ar" if lang == "ar" else "en",
        timezone="Africa/Cairo",
        currency="EGP",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    seed(user=user, db=db)
    _set_session_cookie(response, user)
    return {"email": user.email, "full_name": user.full_name, "is_demo": True}


@router.post("/seed", status_code=status.HTTP_201_CREATED)
def seed(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    copy = CONTENT.get(user.language, CONTENT["en"])
    rng = random.Random(20261222)
    today = date.today()
    now = datetime.now(timezone.utc)

    # --- goals first, so tasks can point at them
    grad = Goal(
        user_id=user.id,
        title=copy["goals"][0][0],
        description=copy["goals"][0][1],
        target_date=today + timedelta(days=60),
        status="active",
    )
    fitness = Goal(
        user_id=user.id,
        title=copy["goals"][1][0],
        description=copy["goals"][1][1],
        target_date=today + timedelta(days=90),
        status="active",
    )
    db.add_all([grad, fitness])
    db.flush()

    for goal, done_count in ((grad, 2), (fitness, 2)):
        for position, title in enumerate(copy["milestones"][goal.title]):
            db.add(GoalMilestone(goal_id=goal.id, title=title, is_done=position < done_count, position=position))

    # --- tasks
    goal_by_index = {0: grad.id, 1: fitness.id}
    tasks = copy["tasks"]
    for title, priority, status_, category, due_offset, minutes, goal_index in tasks:
        goal_id = goal_by_index.get(goal_index) if goal_index is not None else None
        due = datetime.combine(today + timedelta(days=due_offset), time(18, 0), tzinfo=timezone.utc)
        task = Task(
            user_id=user.id,
            title=title,
            priority=priority,
            status=status_,
            category=category,
            due_at=due,
            estimated_minutes=minutes,
            goal_id=goal_id,
            created_at=now - timedelta(days=rng.randint(1, 9)),
            completed_at=now - timedelta(days=abs(due_offset)) if status_ == "done" else None,
        )
        db.add(task)

    # --- transactions over six months
    for months_back in range(5, -1, -1):
        first = (today.replace(day=1) - timedelta(days=months_back * 30)).replace(day=1)
        db.add(
            Transaction(
                user_id=user.id,
                type="income",
                category="salary",
                amount=Decimal("9000.00"),
                currency=user.currency,
                transaction_date=first,
                description=copy["income"],
            )
        )
        month_len = 28
        db.add(
            Transaction(
                user_id=user.id,
                type="expense",
                category="rent",
                amount=FIXED_RENT,
                currency=user.currency,
                transaction_date=first + timedelta(days=1),
                description=copy["rent"],
            )
        )
        for category, (times, low, high) in EXPENSE_PATTERN.items():
            for _ in range(max(1, times + rng.randint(-1, 1))):
                amount = Decimal(str(round(rng.uniform(low, high), 2)))
                day = rng.randint(1, month_len)
                db.add(
                    Transaction(
                        user_id=user.id,
                        type="expense",
                        category=category,
                        amount=amount,
                        currency=user.currency,
                        transaction_date=first + timedelta(days=day - 1),
                        description=None,
                    )
                )

    db.add_all(
        [
            Budget(user_id=user.id, category="food", limit_amount=Decimal("1600.00"), currency=user.currency),
            Budget(user_id=user.id, category="transport", limit_amount=Decimal("600.00"), currency=user.currency),
            Budget(user_id=user.id, category="fun", limit_amount=Decimal("500.00"), currency=user.currency),
            Budget(user_id=user.id, category="study", limit_amount=Decimal("700.00"), currency=user.currency),
        ]
    )

    # --- habits with 45 days of logs
    habit_specs = copy["habits"]
    for name, frequency, target, color, probability in habit_specs:
        habit = Habit(
            user_id=user.id,
            name=name,
            frequency=frequency,
            target_per_week=target,
            color=color,
            is_active=True,
        )
        db.add(habit)
        db.flush()
        for back in range(45, -1, -1):
            day = today - timedelta(days=back)
            if rng.random() < probability:
                db.add(HabitLog(habit_id=habit.id, log_date=day, completed=True))

    # --- appointments for the coming week, plus one tonight
    for title, offset, hour, minutes, place in copy["events"]:
        start = datetime.combine(today + timedelta(days=offset), time(hour=hour), tzinfo=timezone.utc)
        db.add(
            Event(
                user_id=user.id,
                title=title,
                starts_at=start,
                ends_at=start + timedelta(minutes=minutes),
                location=place,
            )
        )

    db.commit()
    return {"seeded": True, "tasks": len(tasks), "months_of_transactions": 6, "habits": len(habit_specs)}


@router.delete("/data", status_code=status.HTTP_204_NO_CONTENT)
def clear_my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Remove this user's data but keep the account."""
    for model in (Event, Task, Transaction, Budget, Habit, Goal, AIConversation):
        db.execute(delete(model).where(model.user_id == user.id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
