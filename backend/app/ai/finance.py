"""Finance analytics: monthly series, category split, budgets, forecast.

All functions take plain lists of rows and return plain dicts, so they can be
tested without a database and explained without a framework.
"""
from __future__ import annotations

import calendar
from collections import defaultdict
from datetime import date
from decimal import Decimal

import math


def _fit_line(xs: list[float], ys: list[float]) -> tuple[float, float]:
    """Least-squares straight line through the points: returns (slope, intercept).

    Plain arithmetic instead of a machine-learning library: one feature, so the
    closed-form solution is exact and the app stays light enough for a serverless
    function.
    """
    n = len(xs)
    if n == 0:
        return 0.0, 0.0
    mean_x = sum(xs) / n
    mean_y = sum(ys) / n
    denom = sum((x - mean_x) ** 2 for x in xs)
    if denom == 0:
        return 0.0, mean_y
    slope = sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys)) / denom
    return slope, mean_y - slope * mean_x


def _d(value) -> float:
    return float(Decimal(str(value)))


def month_key(d: date) -> str:
    return f"{d.year:04d}-{d.month:02d}"


def month_range(end: date, count: int) -> list[str]:
    """The last `count` months ending with the month of `end`, oldest first."""
    keys: list[str] = []
    year, month = end.year, end.month
    for _ in range(count):
        keys.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    return list(reversed(keys))


def monthly_series(transactions, end: date, count: int = 6) -> list[dict]:
    keys = month_range(end, count)
    income = defaultdict(float)
    expense = defaultdict(float)
    for t in transactions:
        key = month_key(t.transaction_date)
        if t.type == "income":
            income[key] += _d(t.amount)
        else:
            expense[key] += _d(t.amount)

    series = []
    for key in keys:
        inc, exp = round(income[key], 2), round(expense[key], 2)
        series.append(
            {
                "month": key,
                "income": inc,
                "expense": exp,
                "net": round(inc - exp, 2),
                "savings_rate": round((inc - exp) / inc * 100, 1) if inc else None,
            }
        )
    return series


def category_breakdown(transactions, month: str) -> list[dict]:
    totals = defaultdict(float)
    for t in transactions:
        if t.type == "expense" and month_key(t.transaction_date) == month:
            totals[t.category] += _d(t.amount)
    total = sum(totals.values())
    rows = [
        {"category": cat, "amount": round(amount, 2), "share": round(amount / total * 100, 1) if total else 0}
        for cat, amount in totals.items()
    ]
    return sorted(rows, key=lambda r: r["amount"], reverse=True)


def category_movers(transactions, end: date) -> list[dict]:
    """Biggest category changes between last month and the month before."""
    keys = month_range(end, 2)
    if len(keys) < 2:
        return []
    prev, cur = keys[0], keys[1]
    prev_totals = defaultdict(float)
    cur_totals = defaultdict(float)
    for t in transactions:
        if t.type != "expense":
            continue
        k = month_key(t.transaction_date)
        if k == prev:
            prev_totals[t.category] += _d(t.amount)
        elif k == cur:
            cur_totals[t.category] += _d(t.amount)

    movers = []
    for cat in set(prev_totals) | set(cur_totals):
        before, now = prev_totals[cat], cur_totals[cat]
        if before == 0 and now == 0:
            continue
        change = now - before
        pct = (change / before * 100) if before else None
        movers.append(
            {
                "category": cat,
                "previous": round(before, 2),
                "current": round(now, 2),
                "change": round(change, 2),
                "change_pct": round(pct, 1) if pct is not None else None,
            }
        )
    return sorted(movers, key=lambda m: abs(m["change"]), reverse=True)


def budget_status(budgets, transactions, today: date) -> list[dict]:
    month = month_key(today)
    spent = defaultdict(float)
    for t in transactions:
        if t.type == "expense" and month_key(t.transaction_date) == month:
            spent[t.category] += _d(t.amount)

    days_in_month = calendar.monthrange(today.year, today.month)[1]
    days_left = max(days_in_month - today.day, 0)

    rows = []
    for b in budgets:
        limit = _d(b.limit_amount)
        used = spent.get(b.category, 0.0)
        pct = used / limit * 100 if limit else 0
        # Straight-line projection: what this month costs if today's pace holds.
        projected = used / today.day * days_in_month if today.day else used
        rows.append(
            {
                "id": str(b.id),
                "category": b.category,
                "limit": round(limit, 2),
                "spent": round(used, 2),
                "remaining": round(limit - used, 2),
                "used_pct": round(pct, 1),
                "projected": round(projected, 2),
                "over_budget": used > limit,
                "will_exceed": projected > limit,
                "days_left": days_left,
            }
        )
    return sorted(rows, key=lambda r: r["used_pct"], reverse=True)


def forecast_next_month(series: list[dict]) -> dict:
    """Predict next month's spending with a regression, and prove it beats a baseline.

    Baseline = the average of the last three months, which is what a person
    would guess without any model. The regression has to do better on the most
    recent month it was not trained on, otherwise we report the baseline.
    """
    points = [(i, s["expense"]) for i, s in enumerate(series)]
    points = [(i, v) for i, v in points if v > 0]
    if len(points) < 4:
        return {
            "available": False,
            "reason": "Not enough months of spending yet. Log at least four months to forecast.",
        }

    xs = [float(p[0]) for p in points]
    ys = [float(p[1]) for p in points]

    # Backtest: train on everything but the last month, predict that month.
    slope_b, intercept_b = _fit_line(xs[:-1], ys[:-1])
    pred_last = slope_b * xs[-1] + intercept_b
    baseline_last = sum(ys[-3:-1]) / len(ys[-3:-1])
    model_error = abs(pred_last - ys[-1])
    baseline_error = abs(baseline_last - ys[-1])

    # Final model uses every month.
    slope, intercept = _fit_line(xs, ys)
    next_month = slope * float(len(series)) + intercept
    next_month = max(next_month, 0.0)

    model_better = bool(model_error <= baseline_error)

    # A straight line fitted to six noisy months can shoot far outside anything
    # the user has ever spent. If the prediction leaves the observed range by
    # more than 50%, it is not a forecast, it is extrapolation noise, so we fall
    # back to the average and say so.
    plausible = bool(0.5 * min(ys) <= next_month <= 1.5 * max(ys))
    use_model = model_better and plausible
    predicted = next_month if use_model else baseline_last

    return {
        "available": True,
        "predicted_expense": round(predicted, 2),
        "model": "linear_regression" if use_model else "three_month_average",
        "model_mae": round(float(model_error), 2),
        "baseline_mae": round(float(baseline_error), 2),
        "slope_per_month": round(slope, 2),
        "trend": "up" if slope > 0 else "down" if slope < 0 else "flat",
        "fell_back": not use_model and model_better,
        "trained_on_months": len(points),
    }


def spending_anomalies(transactions, end: date, months: int = 6) -> list[dict]:
    """Flag category-months whose spend is far above that category's own norm."""
    keys = month_range(end, months)
    per_category = defaultdict(dict)
    for t in transactions:
        if t.type != "expense":
            continue
        k = month_key(t.transaction_date)
        if k in keys:
            per_category[t.category][k] = per_category[t.category].get(k, 0.0) + _d(t.amount)

    current = keys[-1]
    found = []
    for cat, by_month in per_category.items():
        history = [v for k, v in by_month.items() if k != current]
        if len(history) < 2:
            continue
        mean = sum(history) / len(history)
        std = math.sqrt(sum((v - mean) ** 2 for v in history) / len(history))
        if std == 0:
            continue
        value = by_month.get(current, 0.0)
        z = (value - mean) / std
        if z >= 1.5:
            found.append(
                {
                    "category": cat,
                    "current": round(value, 2),
                    "average": round(mean, 2),
                    "z_score": round(z, 2),
                }
            )
    return sorted(found, key=lambda a: a["z_score"], reverse=True)
