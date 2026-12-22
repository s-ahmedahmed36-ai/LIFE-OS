# Talking about LIFE OS in an interview

The goal is not to recite features. It is to answer "tell me about a project" in ninety seconds, then survive the follow-ups. Each section below is one thing to know, with the question that usually follows.

## The ninety-second version

"I built LIFE OS, a web app that keeps tasks, money, habits and goals in one place, with an assistant that answers from the user's own data. The frontend is React and TypeScript with Tailwind, the backend is FastAPI with SQLAlchemy over Postgres, and the two are served from one service so there is one deploy and no CORS. The part I am proudest of is the analytics: it ranks tasks with a transparent scoring rule, forecasts next month's spending with a regression that has to beat a simple average on held-out data before I trust it, and refuses to predict outside the range the user has actually spent. There are twelve end-to-end tests, including one that proves a second account cannot read another account's rows."

## Questions you will get, and the honest answers

**"Why FastAPI and not Node?"**
Because the analytics are Python. pandas, NumPy and scikit-learn are the reason the assistant can be grounded rather than generic, and putting that behind a Python API keeps one language on the server. If the app were only CRUD, Node would have been fine.

**"Why one service instead of separate frontend and backend?"**
Two URLs means CORS, two deploys and two things to break. FastAPI serves the built React bundle and the API, so the cookie is same-origin, which also lets me use an httpOnly cookie instead of storing a token in localStorage.

**"Walk me through authentication."**
Passwords are hashed with bcrypt, cost 12, never stored or logged in plain text. Signing in issues a signed JWT with the user id in the `sub` claim, set as an httpOnly cookie with SameSite=Lax, so page JavaScript cannot read it and a cross-site form post will not carry it. Every request resolves that token to a user, and every query filters by that user's id. Failed logins are rate limited per email in memory.

**"How do you know one user cannot see another's data?"**
There is a test for it: two accounts, the second tries to list, patch and delete the first's task and gets an empty list and 404s. I return 404 rather than 403 so the API does not even confirm the row exists.

**"What was the hardest bug?"**
The spending forecast predicted 21,000 EGP for a user who had never spent more than 7,000. The regression was mathematically fine; six noisy months just let a straight line extrapolate. I added a guard: if the prediction leaves the observed range by more than 50%, fall back to the three-month average and say so. The lesson I took is that a model needs a baseline and a sanity check before it needs to be clever.

**"How do you know the forecast is any good?"**
I backtest it: train on every month except the most recent, predict that month, and compare its error with a baseline that needs no model, the average of the previous three months. The API returns both errors, and the model is only used when it actually won. In the current seeded data the baseline often wins, and the UI then says "projected from your last three months" instead of pretending a model did it.

**"Why is the assistant not just an LLM call?"**
Because an LLM would invent numbers. The assistant matches the question to an intent, then writes the answer from computed values: this month's spend, the top category, the budget that is about to break, the tasks ranked with their scores. Every answer shows the figures it used. An LLM can be added later to phrase those verified numbers, which is a much smaller risk than asking it to produce them.

**"How does the task ranking work?"**
Five weighted parts: priority, deadline urgency, whether it is already started, staleness, and whether it feeds a goal. The score and its parts are returned, so the UI can explain why something is first. The weights are a product decision kept in one file.

**"What about the database design?"**
Nine tables: users, tasks, transactions, budgets, habits, habit_logs, goals, goal_milestones, ai_conversations, ai_messages. Every personal row carries a user id with a foreign key and `ON DELETE CASCADE`, so deleting an account really deletes the data. Money is `NUMERIC(12,2)`, never a float. Timestamps are timezone-aware. Habit logs have a unique constraint on (habit, date), so logging the same day twice updates instead of duplicating.

**"What would you do differently?"**
Migrations. I create tables on startup, which is fine for one developer and not fine for a team; Alembic would come first. Then Redis for rate limiting so it survives more than one process, and refresh tokens so a stolen session expires sooner than seven days.

**"What is not finished?"**
Custom domain, backups, monitoring, and a proper deploy pipeline. The app runs on SQLite locally and Postgres in production from the same code, so the deploy is configuration, not code.

## Two things to demonstrate live

1. **The isolation test.** Run `python -m pytest -q` and show the test that proves one account cannot touch another's rows.
2. **The assistant's grounding.** Ask it "analyse my spending", then point at the "based on" chips and the same numbers on the finance screen. That is the difference between this and a chatbot.

## What to say if asked about the design

The palette is two colours, navy and green, on a soft blue-grey, with white cards: one accent for action, one for progress. Arabic is a first-class language, not a translation layer: the layout mirrors with logical CSS properties (`ms-`, `pe-`, `start-`), numbers stay Latin because that is what Egyptian apps do, and the demo data is written in both languages so the Arabic view is Arabic all the way through.
