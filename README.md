# LIFE OS

**Your Life, Organized.** A single place for tasks, money, habits and goals, with an assistant that answers from your own numbers instead of generic advice.

Arabic and English, right to left and left to right, light and dark, phone and desktop.

---

### Removing an account

A signed-in user can close their own account and delete its data, with their password, at `DELETE /api/auth/me`. For cleaning up a test or demo account without a SQL console there is `DELETE /api/admin/users?email=...`, which needs `ADMIN_TOKEN` set in the environment and sent as the `X-Admin-Token` header. With no token set, the admin routes answer 403.

## The assistant

The assistant answers from the numbers the app already computed, never from thin air. Two paths produce that answer, and they live in one function, `generate_reply(question, snapshot, lang)` in `backend/app/ai/provider.py`:

- **With `GEMINI_API_KEY` set** (server environment only), the question and the grounded snapshot go to Gemini, which is instructed to use nothing but those numbers. If the call fails for any reason, including a bad key or a quota error, the template answers instead.
- **With no key**, the template engine in `backend/app/ai/assistant.py` matches the question to an intent and writes the reply from the same snapshot.

The user never sees an error page because of the model, and the key never reaches the browser.

## Database and migrations

The schema is owned by Alembic, not by `create_all`. Every table in the app comes
from a migration in `backend/migrations/versions/`, and the API runs
`alembic upgrade head` once when it boots (see `backend/app/database/migrations.py`).

```bash
cd backend
python -m alembic revision --autogenerate -m "what changed"   # after a model change
python -m alembic upgrade head                                # apply it
python -m alembic downgrade -1                                # undo the last one
```

A database created before migrations existed already has the tables but no
`alembic_version` row. On the first boot it is stamped at the first revision and
then upgraded normally, so nothing is dropped and nothing is created twice.

The tests build their schema from the migrations too, so a model change that was
never turned into a migration fails `pytest` instead of production.

---

## Run it on your own machine

Windows, one command:

```powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1
```

macOS or Linux:

```bash
./run.sh
```

The first run creates a Python environment, installs the packages, builds the interface, starts the server and opens <http://127.0.0.1:8000>. After that it starts in a few seconds.

Nothing else is needed to try it: with no database configured, LIFE OS uses a local SQLite file (`backend/lifeos.db`). To use Postgres instead, set `DATABASE_URL` in `backend/.env`.

**Then:** create an account, and press **Load sample data** on the empty dashboard to fill it with six months of realistic data.

---

## What it does

| Screen | What is really there |
| --- | --- |
| Dashboard | Today's tasks, overdue count, this month's spending, habit ticks, the assistant's read of the day, and the next three things ranked by score |
| Planner | Tasks with priority, deadline, category, estimate and a linked goal; a week strip that filters by day |
| Finance | Income and expenses, monthly budgets with over-limit warnings, six-month charts, and next month's forecast |
| Habits | Daily or weekly habits, a clickable 30-day grid, current and best streak, weekly target progress |
| Goals | Goals with milestones, progress derived from what is actually done, and a projected finish date at your current pace |
| Analytics | Completion rate, savings rate, habit consistency, biggest category changes, unusual spending, forecast |
| Assistant | Ask in Arabic or English; every answer is built from your rows and shows which figures it used |
| Settings | Profile, language, currency, timezone, password, data export, clear data, delete account |

---

## How it is built

```
LIFE-OS/
├── backend/                 FastAPI application
│   ├── app/
│   │   ├── api/             one file per feature: auth, users, tasks, finance, habits, goals, analytics, ai, demo
│   │   ├── models/          the nine tables, in SQLAlchemy
│   │   ├── schemas/         what the API accepts and returns (Pydantic)
│   │   ├── services/        password hashing, JWT, goal progress
│   │   ├── ai/              the analytics engine and the assistant
│   │   ├── database/        engine and session
│   │   ├── config.py        settings from environment variables
│   │   └── main.py          the app: routes, security headers, serving the interface
│   ├── tests/               12 end-to-end tests through HTTP
│   └── requirements.txt
├── frontend/                React + TypeScript + Tailwind
│   └── src/
│       ├── pages/           one file per screen
│       ├── components/      the shell, the cards, the modal, the small pieces
│       ├── context/         signed-in user, language, theme, toasts
│       ├── lib/             API client, types, formatting
│       └── i18n/            every string, in Arabic and English
├── docs/                    architecture, the AI engine, the interview guide
├── run.ps1 / run.sh         one-command start
└── .env.example
```

**Stack:** React 19 + TypeScript + Vite + Tailwind 4, Recharts, i18next · FastAPI + SQLAlchemy 2 + Pydantic 2 · PostgreSQL in production, SQLite locally · JWT session in an httpOnly cookie, bcrypt password hashing · pandas, NumPy and scikit-learn for the analytics.

One service serves both the API and the built interface, so there is one URL, no CORS in production, and one thing to deploy.

---

## Security and privacy

- Passwords are hashed with bcrypt and never stored or logged in plain text.
- The session is a signed JWT inside an `httpOnly` cookie, so page JavaScript cannot read it.
- Every query filters by the signed-in user; a second account gets a 404, not another account's data. There is a test for exactly that.
- Failed logins are rate limited per email address.
- The account can be deleted, which removes every task, transaction, habit, goal, budget and conversation with it.
- All of the user's data can be exported as one JSON file.
- Money is stored as `NUMERIC(12, 2)`, never a float.

---

## The AI, in one paragraph

There is no chatbot wrapper. Three deterministic models read the user's rows, and the assistant writes its answer from their output: task ranking scores every open task on priority, deadline, whether it has been started, and whether it feeds a goal, and returns the score with its parts so the interface can explain it; the expense forecast fits a regression on monthly spending, tests it against a three-month average on a month held out of training, and refuses to predict outside the range the user has actually spent; habit and goal analysis compute streaks, consistency, and whether the current pace reaches the deadline. Because the numbers come from the database, the assistant can say "you spent 6,186 EGP, 40% of it on rent, and food is on pace to pass its 1,600 limit" and be right.

`docs/ai.md` has the details, including the backtest numbers.

---

## Tests

```bash
cd backend
python -m pytest -q
```

12 tests: registration and login, duplicate email, weak password, task CRUD, one account unable to read or touch another's rows, transactions and monthly totals, budget over-limit detection, habit logging that never duplicates a day, goal progress following milestones, the assistant quoting real figures, account deletion cascading, and the data export.

---

## Deploying

Set `DATABASE_URL` to a Postgres connection string, `JWT_SECRET` to a long random value, `ENVIRONMENT=production` and `COOKIE_SECURE=true`, then run the same app. It serves the built interface from `frontend/dist`, so a single web service is enough. Full steps in `docs/deploy.md`.
