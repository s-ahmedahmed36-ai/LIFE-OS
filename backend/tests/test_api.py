"""End-to-end tests through the HTTP layer, the way the browser uses it."""
from datetime import date, timedelta


def test_register_login_logout(client):
    res = client.post(
        "/api/auth/register",
        json={"full_name": "Sara Ali", "email": "sara@example.com", "password": "passw0rd1"},
    )
    assert res.status_code == 201
    assert res.json()["email"] == "sara@example.com"
    assert "password_hash" not in res.json()

    assert client.get("/api/auth/me").status_code == 200
    client.post("/api/auth/logout")
    assert client.get("/api/auth/me").status_code == 401

    assert client.post("/api/auth/login", json={"email": "sara@example.com", "password": "wrong"}).status_code == 401
    ok = client.post("/api/auth/login", json={"email": "sara@example.com", "password": "passw0rd1"})
    assert ok.status_code == 200


def test_duplicate_email_rejected(client):
    body = {"full_name": "Omar", "email": "omar@example.com", "password": "passw0rd1"}
    assert client.post("/api/auth/register", json=body).status_code == 201
    assert client.post("/api/auth/register", json=body).status_code == 409


def test_weak_password_rejected(client):
    res = client.post("/api/auth/register", json={"full_name": "Weak", "email": "w@example.com", "password": "abcdefgh"})
    assert res.status_code == 422


def test_task_crud(auth_client):
    created = auth_client.post("/api/tasks", json={"title": "Write the tests", "priority": "high"})
    assert created.status_code == 201
    task_id = created.json()["id"]

    listed = auth_client.get("/api/tasks").json()
    assert any(t["id"] == task_id for t in listed)

    done = auth_client.patch(f"/api/tasks/{task_id}", json={"status": "done"})
    assert done.status_code == 200
    assert done.json()["completed_at"] is not None

    assert auth_client.delete(f"/api/tasks/{task_id}").status_code == 204
    assert all(t["id"] != task_id for t in auth_client.get("/api/tasks").json())


def test_one_user_cannot_see_another_users_data(client):
    """Two browsers, two accounts: the second sees nothing of the first."""
    from fastapi.testclient import TestClient

    from app.main import app

    client.post("/api/auth/register", json={"full_name": "Ann", "email": "a@example.com", "password": "passw0rd1"})
    mine = client.post("/api/tasks", json={"title": "Private task"}).json()

    other = TestClient(app)
    res = other.post("/api/auth/register", json={"full_name": "Ben", "email": "b@example.com", "password": "passw0rd1"})
    assert res.status_code == 201
    assert other.get("/api/tasks").json() == []
    assert other.patch(f"/api/tasks/{mine['id']}", json={"title": "hijack"}).status_code == 404
    assert other.delete(f"/api/tasks/{mine['id']}").status_code == 404


def test_transactions_and_overview(auth_client):
    today = date.today().isoformat()
    auth_client.post(
        "/api/transactions",
        json={"type": "income", "category": "salary", "amount": 9000, "transaction_date": today},
    )
    auth_client.post(
        "/api/transactions",
        json={"type": "expense", "category": "food", "amount": 250.5, "transaction_date": today},
    )
    txs = auth_client.get("/api/transactions").json()
    assert len(txs) >= 2

    overview = auth_client.get("/api/analytics/overview").json()
    assert overview["finance"]["month_expense"] >= 250.5
    assert overview["finance"]["month_income"] >= 9000
    assert overview["user"]["currency"] == "EGP"


def test_budget_status(auth_client):
    today = date.today().isoformat()
    auth_client.post("/api/budgets", json={"category": "food", "limit_amount": 1000})
    auth_client.post(
        "/api/transactions",
        json={"type": "expense", "category": "food", "amount": 1200, "transaction_date": today},
    )
    overview = auth_client.get("/api/analytics/overview").json()
    food = next(b for b in overview["finance"]["budgets"] if b["category"] == "food")
    assert food["over_budget"] is True
    assert food["used_pct"] == 120.0


def test_habit_log_is_idempotent(auth_client):
    habit = auth_client.post("/api/habits", json={"name": "Read", "target_per_week": 7}).json()
    today = date.today().isoformat()
    auth_client.post(f"/api/habits/{habit['id']}/logs", json={"log_date": today, "completed": True})
    auth_client.post(f"/api/habits/{habit['id']}/logs", json={"log_date": today, "completed": True})
    habits = auth_client.get("/api/habits").json()
    mine = next(h for h in habits if h["id"] == habit["id"])
    assert len(mine["logs"]) == 1


def test_goal_progress_follows_milestones(auth_client):
    goal = auth_client.post("/api/goals", json={"title": "Ship v1"}).json()
    for title in ("Schema", "Auth", "Deploy"):
        goal = auth_client.post(f"/api/goals/{goal['id']}/milestones", json={"title": title}).json()
    assert goal["progress"] == 0

    first = goal["milestones"][0]["id"]
    goal = auth_client.patch(f"/api/goals/{goal['id']}/milestones/{first}", json={"is_done": True}).json()
    assert goal["progress"] == 33

    task = auth_client.post("/api/tasks", json={"title": "Linked", "goal_id": goal["id"]}).json()
    assert task["goal_id"] == goal["id"]


def test_assistant_answers_from_real_data(auth_client):
    today = date.today().isoformat()
    auth_client.post("/api/tasks", json={"title": "Finish the poster", "priority": "high"})
    auth_client.post(
        "/api/transactions",
        json={"type": "expense", "category": "food", "amount": 450, "transaction_date": today},
    )
    res = auth_client.post("/api/ai/chat", json={"message": "Analyse my spending"})
    assert res.status_code == 200
    body = res.json()
    assert "450" in body["reply"]
    assert body["used"]
    assert body["conversation_id"]


def test_account_deletion_removes_everything(client):
    client.post("/api/auth/register", json={"full_name": "Temp", "email": "temp@example.com", "password": "passw0rd1"})
    client.post("/api/tasks", json={"title": "temp task"})
    assert client.request("DELETE", "/api/users/me", json={"password": "passw0rd1"}).status_code == 204
    assert client.get("/api/auth/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": "temp@example.com", "password": "passw0rd1"}).status_code == 401


def test_export_contains_own_data(auth_client):
    auth_client.post("/api/tasks", json={"title": "Exported task"})
    data = auth_client.get("/api/users/me/export").json()
    assert any(t["title"] == "Exported task" for t in data["tasks"])
    assert data["profile"]["email"] == "ahmed@example.com"


def _register(client, email="ahmed@example.com"):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ahmed Gamaa",
            "email": email,
            "password": "testpass123",
            "language": "en",
            "timezone": "Africa/Cairo",
            "currency": "EGP",
        },
    )
    assert res.status_code == 201, res.text


def test_events_crud_and_are_private(client):
    """An appointment can be created, edited, listed and deleted - by its owner only."""
    _register(client)
    # Times are relative to now, not pinned to a date: a fixed date turns this
    # test red the moment the clock walks past it.
    from datetime import datetime, timedelta, timezone

    start = (datetime.now(timezone.utc) + timedelta(hours=5)).replace(microsecond=0)
    end = start + timedelta(hours=1)
    created = client.post(
        "/api/events",
        json={
            "title": "Dentist",
            "starts_at": start.isoformat(),
            "ends_at": end.isoformat(),
            "location": "Mohandessin",
        },
    )
    assert created.status_code == 201, created.text
    event = created.json()
    assert event["title"] == "Dentist"
    assert event["all_day"] is False

    # the week window used by the calendar grid returns it
    window_from = (start - timedelta(days=2)).isoformat()
    window_to = (start + timedelta(days=5)).isoformat()
    # params= encodes the "+" in an ISO offset; a raw query string turns it into a space.
    listed = client.get("/api/events", params={"from": window_from, "to": window_to})
    assert listed.status_code == 200
    assert [item["id"] for item in listed.json()] == [event["id"]]

    # upcoming=N is what the dashboard asks for
    upcoming = client.get("/api/events?upcoming=3")
    assert upcoming.status_code == 200
    assert len(upcoming.json()) == 1

    edited = client.patch(f"/api/events/{event['id']}", json={"title": "Dentist (moved)"})
    assert edited.status_code == 200
    assert edited.json()["title"] == "Dentist (moved)"

    # a second account sees nothing and cannot touch the row
    client.post("/api/auth/logout")
    _register(client, "other@example.com")
    assert client.get("/api/events").json() == []
    assert client.get("/api/events?upcoming=5").json() == []
    assert client.delete(f"/api/events/{event['id']}").status_code == 404

    client.post("/api/auth/logout")
    client.post("/api/auth/login", json={"email": "ahmed@example.com", "password": "testpass123"})
    assert client.delete(f"/api/events/{event['id']}").status_code == 204
    assert client.get("/api/events").json() == []


def test_event_end_defaults_and_validation(client):
    """An end time is filled in when it is missing, and never before the start."""
    _register(client)
    created = client.post("/api/events", json={"title": "Call", "starts_at": "2026-12-24T15:00:00+02:00"})
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["ends_at"].startswith("2026-12-24T16:00")

    bad = client.post(
        "/api/events",
        json={"title": "Backwards", "starts_at": "2026-12-24T15:00:00+02:00", "ends_at": "2026-12-24T14:00:00+02:00"},
    )
    assert bad.status_code == 422


def test_daily_brief_is_grounded_and_private(auth_client):
    """The dashboard's one-line brief comes from the same seam as the chat."""
    auth_client.post("/api/tasks", json={"title": "Renew the passport", "priority": "high"})
    brief = auth_client.get("/api/ai/daily-brief")
    assert brief.status_code == 200, brief.text
    assert brief.json()["reply"].strip()


def test_closing_your_own_account_removes_its_data(client):
    client.post("/api/auth/register", json={"full_name": "Gone", "email": "gone@example.com", "password": "passw0rd1"})
    client.post("/api/tasks", json={"title": "Should disappear"})

    assert client.request("DELETE", "/api/auth/me", json={"password": "wrong"}).status_code == 403
    assert client.request("DELETE", "/api/auth/me", json={"password": "passw0rd1"}).status_code == 204
    assert client.get("/api/auth/me").status_code == 401

    # The address is free again and the new account starts with nothing.
    again = client.post("/api/auth/register", json={"full_name": "New", "email": "gone@example.com", "password": "passw0rd1"})
    assert again.status_code == 201
    assert client.get("/api/tasks").json() == []


def test_admin_delete_is_off_until_a_token_is_set(client, monkeypatch):
    from app.config import settings

    client.post("/api/auth/register", json={"full_name": "Cleanup", "email": "clean@example.com", "password": "passw0rd1"})
    client.post("/api/tasks", json={"title": "Cleanup me"})

    # No token configured: the route refuses to exist for anyone.
    assert client.delete("/api/admin/users", params={"email": "clean@example.com"}).status_code == 403

    monkeypatch.setattr(settings, "admin_token", "test-admin-token")
    assert (
        client.delete("/api/admin/users", params={"email": "clean@example.com"}, headers={"X-Admin-Token": "wrong"}).status_code
        == 401
    )
    assert client.get("/api/admin/users", headers={"X-Admin-Token": "test-admin-token"}).json() == [
        {
            "id": client.get("/api/auth/me").json()["id"],
            "email": "clean@example.com",
            "full_name": "Cleanup",
            "created_at": client.get("/api/auth/me").json()["created_at"],
        }
    ]

    removed = client.delete("/api/admin/users", params={"email": "clean@example.com"}, headers={"X-Admin-Token": "test-admin-token"})
    assert removed.status_code == 200
    assert removed.json()["removed"]["tasks"] == 1
    assert client.get("/api/auth/me").status_code == 401
    assert client.delete("/api/admin/users", params={"email": "clean@example.com"}, headers={"X-Admin-Token": "test-admin-token"}).status_code == 404


def test_upcoming_compares_against_an_aware_utc_now():
    """The dashboard's "upcoming" query must never compare aware event times
    with a naive datetime: that silently shifts the window by the server's
    offset, which is how a panel ends up empty while the calendar is full."""
    from datetime import datetime, timedelta, timezone

    from app.api.events import upcoming_threshold

    moment = upcoming_threshold()
    assert moment.tzinfo is not None
    assert moment.utcoffset() == timedelta(0)

    # A naive datetime handed in is read as UTC rather than dropped.
    assert upcoming_threshold(datetime(2030, 1, 1, 12, 0)).utcoffset() == timedelta(0)
    # A Cairo wall-clock time is converted, not relabelled.
    cairo = datetime(2030, 1, 1, 12, 0, tzinfo=timezone(timedelta(hours=2)))
    assert upcoming_threshold(cairo) == datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc)


def test_upcoming_returns_future_events_only(auth_client):
    """The exact shape the browser sends: aware ISO times, Cairo evening."""
    from datetime import datetime, timedelta, timezone

    now = datetime.now(timezone.utc)
    later = now + timedelta(hours=3)
    earlier = now - timedelta(hours=3)

    def make(title, start, end):
        res = auth_client.post(
            "/api/events",
            json={"title": title, "starts_at": start.isoformat(), "ends_at": end.isoformat()},
        )
        assert res.status_code == 201
        return res.json()["id"]

    upcoming_id = make("Cairo evening", later, later + timedelta(hours=1))
    past_id = make("Yesterday", earlier, earlier + timedelta(hours=1))

    listed = auth_client.get("/api/events?upcoming=5").json()
    ids = [event["id"] for event in listed]
    assert upcoming_id in ids
    assert past_id not in ids

    # An appointment that started an hour ago but has not ended yet is still upcoming.
    running_start = now - timedelta(minutes=30)
    running_id = make("In progress", running_start, now + timedelta(minutes=30))
    assert running_id in [event["id"] for event in auth_client.get("/api/events?upcoming=5").json()]


def test_assistant_answers_from_the_template_without_a_key(auth_client, monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "gemini_api_key", "")
    res = auth_client.post("/api/ai/chat", json={"message": "how much did I spend this month?"})
    assert res.status_code == 200
    body = res.json()
    assert body["reply"].strip()
    assert body["conversation_id"]


def test_assistant_falls_back_when_the_model_call_fails(auth_client, monkeypatch):
    """A dead key, a quota error or no network must never reach the user as an
    error page: the grounded template answer takes over."""
    from app.ai import provider
    from app.config import settings

    monkeypatch.setattr(settings, "gemini_api_key", "test-key-that-will-not-be-used")

    def boom(question, snapshot, lang):
        raise RuntimeError("model unavailable")

    monkeypatch.setattr(provider, "_gemini_reply", boom)
    res = auth_client.post("/api/ai/chat", json={"message": "how much did I spend this month?"})
    assert res.status_code == 200
    assert res.json()["reply"].strip()


def test_assistant_uses_the_model_when_it_answers(auth_client, monkeypatch):
    from app.ai import provider
    from app.config import settings

    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(
        provider,
        "_gemini_reply",
        lambda question, snapshot, lang: {"reply": "You spent 1,234 EGP.", "used": [], "suggestions": [], "intent": "model"},
    )
    res = auth_client.post("/api/ai/chat", json={"message": "how much did I spend this month?"})
    assert res.status_code == 200
    assert res.json()["reply"] == "You spent 1,234 EGP."


def test_notifications_are_generated_once_and_can_be_read(auth_client, monkeypatch):
    """The feed comes from the account's own data, never duplicates, and can be
    marked read - it is stored, so it survives a reload."""
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from app.services import notifications as notif

    auth_client.post("/api/habits", json={"name": "مشي ٣٠ دقيقة", "frequency": "daily", "target_per_week": 7})

    # 20:00 in the user's own zone: the evening, when "not marked" means missed.
    monkeypatch.setattr(notif, "_local_now", lambda user: datetime(2026, 12, 23, 20, 0, tzinfo=ZoneInfo("Africa/Cairo")))

    first = auth_client.get("/api/notifications").json()
    assert "habit_missed" in [item["kind"] for item in first["items"]]
    assert first["unread"] == len(first["items"])

    # Reading again creates nothing new: one row per fact per day.
    second = auth_client.get("/api/notifications").json()
    assert len(second["items"]) == len(first["items"])

    item = second["items"][0]
    assert item["link"].startswith("/app")
    read = auth_client.post(f"/api/notifications/{item['id']}/read")
    assert read.status_code == 200 and read.json()["read_at"]

    assert auth_client.get("/api/notifications").json()["unread"] == len(second["items"]) - 1
    assert auth_client.post("/api/notifications/read-all").status_code == 204
    assert auth_client.get("/api/notifications").json()["unread"] == 0


def test_notifications_belong_to_one_account(auth_client, monkeypatch):
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from fastapi.testclient import TestClient

    from app.main import app
    from app.services import notifications as notif

    auth_client.post("/api/habits", json={"name": "نوم قبل ١٢:٣٠"})
    monkeypatch.setattr(notif, "_local_now", lambda user: datetime(2026, 12, 23, 20, 0, tzinfo=ZoneInfo("Africa/Cairo")))
    mine = auth_client.get("/api/notifications").json()
    assert mine["items"]

    other = TestClient(app)
    other.post("/api/auth/register", json={"full_name": "Someone", "email": "other@example.com", "password": "passw0rd1"})
    theirs = other.get("/api/notifications").json()
    assert all(item["id"] not in [row["id"] for row in mine["items"]] for item in theirs["items"])


def test_a_passed_block_is_reported_until_it_is_ticked(auth_client, monkeypatch):
    """A calendar block that ended today without a tick raises an item, and
    ticking it retires that item instead of leaving a stale nudge."""
    from datetime import datetime, timedelta, timezone
    from zoneinfo import ZoneInfo

    from app.services import notifications as notif

    evening = datetime(2026, 12, 23, 20, 0, tzinfo=ZoneInfo("Africa/Cairo"))
    end = (evening - timedelta(hours=1)).astimezone(timezone.utc)
    start = end - timedelta(hours=1)
    event = auth_client.post(
        "/api/events",
        json={"title": "بلوك مذاكرة", "starts_at": start.isoformat(), "ends_at": end.isoformat()},
    ).json()

    monkeypatch.setattr(notif, "_local_now", lambda user: evening)
    titles = [item["title"] for item in auth_client.get("/api/notifications").json()["items"]]
    assert any("بلوك مذاكرة" in title for title in titles)

    assert auth_client.patch(f"/api/events/{event['id']}", json={"done": True}).status_code == 200
    after = auth_client.get("/api/notifications").json()["items"]
    assert all("بلوك مذاكرة" not in item["title"] for item in after)


def test_a_block_ticked_late_raises_nothing_after_the_fact(auth_client, monkeypatch):
    from datetime import datetime, timedelta, timezone
    from zoneinfo import ZoneInfo

    from app.services import notifications as notif

    evening = datetime(2026, 12, 23, 21, 0, tzinfo=ZoneInfo("Africa/Cairo"))
    end = (evening - timedelta(hours=2)).astimezone(timezone.utc)
    start = end - timedelta(hours=1)
    event = auth_client.post(
        "/api/events",
        json={"title": "بلوك اتعلّم متأخر", "starts_at": start.isoformat(), "ends_at": end.isoformat()},
    ).json()
    assert event["done_at"] is None

    ticked = auth_client.patch(f"/api/events/{event['id']}", json={"done": True}).json()
    assert ticked["done_at"] is not None

    monkeypatch.setattr(notif, "_local_now", lambda user: evening)
    titles = [item["title"] for item in auth_client.get("/api/notifications").json()["items"]]
    assert all("بلوك اتعلّم متأخر" not in title for title in titles)
