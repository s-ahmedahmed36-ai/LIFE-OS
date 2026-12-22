# The AI engine

No chatbot wrapper. Three deterministic models read the user's rows, and the assistant writes its answer from their output. Every number in an answer comes from the database, which is why the assistant can say "you spent 6,186 EGP, 40% of it on rent" and be right.

Code lives in `backend/app/ai/`:

| File | What it does |
| --- | --- |
| `snapshot.py` | Loads the user's rows once and builds one object the dashboard, analytics page and assistant all read. One source of numbers, so the screen and the answer cannot disagree. |
| `tasks.py` | Scores every open task 0-100. |
| `finance.py` | Monthly series, category split, budget pacing, forecast, anomaly detection. |
| `habits.py` | Streaks, consistency, best day. |
| `goals.py` | Pace and projected finish date. |
| `assistant.py` | Intent detection and the answer text, in Arabic and English. |

## 1. Task ranking

Each open task is scored from five visible parts:

| Part | Weight | Why |
| --- | --- | --- |
| Priority | 0-40 | high 40, medium 25, low 10 |
| Deadline urgency | 0-40 | overdue 40, today 35, tomorrow 30, this week 22, later 12, none 6 |
| Already started | 0-8 | something in progress is easier to finish than to restart |
| Staleness | 0-5 | a task with no deadline that has sat for a week or more |
| Feeds a goal | 0-5 | work that moves a stated goal |

The score is capped at 100 and returned together with its parts, so the interface can explain *why* a task is first instead of asserting it. The weights are a product decision, kept in one place in `tasks.py`.

## 2. Spending forecast, with a baseline

`forecast_next_month()`:

1. Fits a linear regression (scikit-learn) on the last six months of total spending.
2. Backtests it: train on every month except the most recent, predict the most recent, and measure the error.
3. Computes the same error for a baseline that needs no model: the average of the previous three months.
4. Uses the regression **only if it beat the baseline** on that held-out month, and only if its prediction stays within 0.5x to 1.5x of the range the user has actually spent. Otherwise it reports the three-month average and says which one it used.

Point 4 matters. With six noisy months a fitted line can extrapolate to a number the user has never spent; on the seeded data it once predicted 21,000 EGP against a 6,000 actual. Refusing that is more useful than being clever. The guard is `plausible` in `finance.py`.

The UI shows the number and one line about how it was produced. The model error, the baseline error and the held-out comparison stay here and in the API response, because they are the honest part of the claim and the part worth defending in an interview.

## 3. Anomaly detection

For each expense category, the current month is compared with that category's own history using a z-score. Anything at or above 1.5 is flagged as unusual, with the current value, the usual value and the score. Category-specific, so a normally large rent payment never counts as an anomaly while a sudden jump in food does.

## 4. Habits

- **Current streak**: consecutive days up to today; today not being logged yet does not break it.
- **Best streak**: longest consecutive run in the history.
- **30-day rate**: completed days against expected days, where a daily habit expects 30 and a weekly one expects `target_per_week * 30 / 7`.
- **Best weekday**: which day of the week the habit actually gets done.

## 5. Goals

Progress is derived, not typed: the share of milestones done, or the share of linked tasks done, or the number the user typed if the goal has neither. Pace is percentage points per week since creation; the projected finish date comes from that pace and is compared with the target date to answer "on track" or "behind plan".

## 6. The assistant

`answer(question, snapshot, lang)`:

1. Matches the question to one of six intents with a keyword score (Arabic and English keywords in `INTENTS`): plan the day, spending, priorities, goals, habits, time use. No match falls back to a summary.
2. That intent's composer writes the reply from the snapshot, in the user's language, quoting the real figures.
3. Returns the reply, the intent, the list of data points it used, and three follow-up suggestions.

The interface shows the "based on" chips under each answer, so the user can see the grounding rather than trust it.

An LLM can be added later behind the same `answer()` function: the intents and the snapshot stay as they are, and the composer for a given intent would call the model with the computed numbers in the prompt instead of formatting them itself. That is deliberately a later step, because a model that phrases verified numbers is a smaller risk than a model that invents them.

## What was deliberately not built

- No deep learning. There is not enough data per user for it, and a model without a baseline comparison cannot be defended.
- No embeddings or vector search. Six intents do not need them.
- No LLM call in the current version. It needs an API key and a spending decision, neither of which belongs to this stage.
