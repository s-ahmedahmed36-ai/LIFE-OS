"""The life assistant.

How it works, in one paragraph: the question is matched to one of six intents
with a keyword score, then that intent's answer is written from the numbers in
the snapshot. It never invents a figure: every number in the reply is read out
of the user's own rows. That is why it can say "you spent 4,250 EGP this month,
74% of your food budget" instead of "try budgeting better".

An LLM can be added later behind the same `answer()` function (see docs/ai.md);
the intents and the snapshot stay exactly as they are.
"""
from __future__ import annotations

import re

INTENTS = {
    "plan_day": [
        "نظم", "نظيم", "يومي", "خطة", "خطط", "أرتب", "رتب", "جدول", "النهاردة", "النهارده",
        "plan", "organize", "organise", "schedule", "my day", "today",
    ],
    "spending": [
        "مصروف", "مصاريف", "فلوس", "ميزانية", "ميزانيه", "صرفت", "دخل", "توفير", "أوفر",
        "spend", "spent", "expense", "budget", "money", "finance", "save", "income",
    ],
    "priorities": [
        "ابدأ", "أبدأ", "أولوية", "اولويه", "مهم", "أهم", "أركز", "اركز", "البداية",
        "priority", "start", "first", "focus", "important",
    ],
    "goals": ["هدف", "أهداف", "اهداف", "طموح", "goal", "goals", "progress", "target"],
    "habits": ["عادة", "عادات", "التزام", "streak", "habit", "habits", "routine"],
    "time": ["وقتي", "وقت", "توزيع", "ساعات", "time", "hours", "schedule balance"],
}


def detect_intent(question: str) -> str:
    text = question.lower().strip()
    scores = {}
    for intent, words in INTENTS.items():
        hits = sum(1 for w in words if w in text)
        if hits:
            scores[intent] = hits
    if not scores:
        return "summary"
    return max(scores, key=lambda k: scores[k])


def _money(value: float, currency: str, lang: str) -> str:
    rounded = round(float(value), 2)
    if rounded == int(rounded):
        rounded = int(rounded)
    if lang == "ar":
        return f"{rounded:,} {currency}"
    return f"{rounded:,} {currency}"


def _pct(value) -> str:
    if value is None:
        return "—"
    return f"{value}%"


def _rank_reason(parts: dict, lang: str) -> str:
    bits = []
    if parts.get("urgency", 0) >= 35:
        bits.append("الموعد قريب" if lang == "ar" else "due now")
    elif parts.get("urgency", 0) >= 22:
        bits.append("الموعد هذا الأسبوع" if lang == "ar" else "due this week")
    if parts.get("priority", 0) >= 40:
        bits.append("أولوية عالية" if lang == "ar" else "high priority")
    if parts.get("started"):
        bits.append("بدأتها بالفعل" if lang == "ar" else "already started")
    if parts.get("goal"):
        bits.append("مرتبطة بهدف" if lang == "ar" else "feeds a goal")
    return "، ".join(bits) if lang == "ar" else ", ".join(bits)


def _answer_plan_day(s: dict, lang: str) -> str:
    t = s["tasks"]
    h = s["habits"]
    cur = s["user"]["currency"]
    if t["open"] == 0 and h["total_today"] == 0:
        return (
            "يومك فاضي من ناحية المهام والعادات. أضف مهمة واحدة أو عادة واحدة الأول، وأنا أرتب اليوم حواليهم."
            if lang == "ar"
            else "Your day is empty on both tasks and habits. Add one task or one habit first and I will build the day around it."
        )

    lines = []
    if lang == "ar":
        lines.append(f"خطة اليوم — عندك {t['open']} مهمة مفتوحة، منها {t['due_today']} مستحقة النهاردة.")
        if t["overdue"]:
            lines.append(f"فيه {t['overdue']} مهمة متأخرة، دي أول حاجة تتقفل.")
        if t["ranked"]:
            lines.append("الترتيب المقترح:")
            for i, item in enumerate(t["ranked"][:3], start=1):
                reason = _rank_reason(item["parts"], lang)
                lines.append(f"{i}. {item['title']}" + (f" — {reason}" if reason else ""))
        if h["total_today"]:
            lines.append(f"العادات: خلصت {h['done_today']} من {h['total_today']} النهاردة.")
        if t["due_this_week"] > t["due_today"]:
            lines.append(f"باقي الأسبوع فيه {t['due_this_week'] - t['due_today']} مهمة، سيب لها وقت بعد الضهر.")
    else:
        lines.append(f"Today's plan - {t['open']} open tasks, {t['due_today']} due today.")
        if t["overdue"]:
            lines.append(f"{t['overdue']} are overdue; clear those first.")
        if t["ranked"]:
            lines.append("Suggested order:")
            for i, item in enumerate(t["ranked"][:3], start=1):
                reason = _rank_reason(item["parts"], lang)
                lines.append(f"{i}. {item['title']}" + (f" - {reason}" if reason else ""))
        if h["total_today"]:
            lines.append(f"Habits: {h['done_today']} of {h['total_today']} done today.")
        if t["due_this_week"] > t["due_today"]:
            lines.append(f"{t['due_this_week'] - t['due_today']} more are due later this week; leave room for them this afternoon.")
    return "\n".join(lines)


def _answer_spending(s: dict, lang: str) -> str:
    f = s["finance"]
    cur = s["user"]["currency"]
    if f["month_expense"] == 0 and f["month_income"] == 0:
        return (
            "لسه مفيش معاملات مسجلة الشهر ده، فمش هقدر أحلل مصاريفك. سجّل أول مصروف وأول دخل وأنا أحسبلك الصورة كاملة."
            if lang == "ar"
            else "No transactions logged this month yet, so there is nothing real to analyse. Add one expense and one income and I will show you the full picture."
        )

    lines = []
    top = f["categories"][0] if f["categories"] else None
    if lang == "ar":
        lines.append(f"الشهر ده: صرفت {_money(f['month_expense'], cur, lang)} ودخلك {_money(f['month_income'], cur, lang)}، الصافي {_money(f['month_net'], cur, lang)}.")
        if top:
            lines.append(f"أكبر بند هو {top['category']} بـ{_money(top['amount'], cur, lang)} — {top['share']}% من مصاريفك.")
        risky = [b for b in f["budgets"] if b["over_budget"] or b["will_exceed"]]
        if risky:
            first = risky[0]
            lines.append(
                f"تحذير ميزانية: {first['category']} استهلك {_pct(first['used_pct'])} من الحد، وبالسرعة دي هتخلص الشهر على {_money(first['projected'], cur, lang)}."
            )
        elif f["budgets"]:
            lines.append("كل الميزانيات اللي حددتها لسه في الأمان.")
        fc = f["forecast"]
        if fc.get("available"):
            trend = {"up": "صاعد", "down": "نازل", "flat": "ثابت"}[fc["trend"]]
            lines.append(
                f"التوقع للشهر الجاي {_money(fc['predicted_expense'], cur, lang)} والاتجاه {trend}. "
                f"الخطأ في الاختبار {fc['model_mae']} مقابل {fc['baseline_mae']} للمتوسط البسيط."
            )
        if f["anomalies"]:
            a = f["anomalies"][0]
            lines.append(f"فيه بند غير معتاد: {a['category']} وصل {_money(a['current'], cur, lang)} ومتوسطه {_money(a['average'], cur, lang)}.")
    else:
        lines.append(f"This month: spent {_money(f['month_expense'], cur, lang)}, earned {_money(f['month_income'], cur, lang)}, net {_money(f['month_net'], cur, lang)}.")
        if top:
            lines.append(f"Biggest category is {top['category']} at {_money(top['amount'], cur, lang)} - {top['share']}% of your spending.")
        risky = [b for b in f["budgets"] if b["over_budget"] or b["will_exceed"]]
        if risky:
            first = risky[0]
            lines.append(
                f"Budget warning: {first['category']} has used {_pct(first['used_pct'])} of its limit and is on pace to finish the month at {_money(first['projected'], cur, lang)}."
            )
        elif f["budgets"]:
            lines.append("Every budget you set is still inside its limit.")
        fc = f["forecast"]
        if fc.get("available"):
            lines.append(
                f"Next month's forecast is {_money(fc['predicted_expense'], cur, lang)}, trend {fc['trend']}. "
                f"Backtest error {fc['model_mae']} against {fc['baseline_mae']} for a plain three-month average."
            )
        if f["anomalies"]:
            a = f["anomalies"][0]
            lines.append(f"Unusual category: {a['category']} hit {_money(a['current'], cur, lang)} against a usual {_money(a['average'], cur, lang)}.")
    return "\n".join(lines)


def _answer_priorities(s: dict, lang: str) -> str:
    t = s["tasks"]
    if not t["ranked"]:
        return (
            "مفيش مهام مفتوحة، فمفيش حاجة أرتبها. أول ما تضيف مهام هقولك تبدأ بإيه وليه."
            if lang == "ar"
            else "No open tasks, so there is nothing to rank. Add a few and I will tell you what to start with and why."
        )
    lines = []
    if lang == "ar":
        lines.append("ابدأ بالترتيب ده:")
        for i, item in enumerate(t["ranked"][:3], start=1):
            reason = _rank_reason(item["parts"], lang)
            lines.append(f"{i}. {item['title']} — {item['score']}/100" + (f" ({reason})" if reason else ""))
        lines.append("الدرجة بتتكوّن من الأولوية + قرب الموعد + إنك بدأت + ارتباطها بهدف.")
    else:
        lines.append("Start in this order:")
        for i, item in enumerate(t["ranked"][:3], start=1):
            reason = _rank_reason(item["parts"], lang)
            lines.append(f"{i}. {item['title']} - {item['score']}/100" + (f" ({reason})" if reason else ""))
        lines.append("The score is priority weight + deadline urgency + started + goal link.")
    return "\n".join(lines)


def _answer_goals(s: dict, lang: str) -> str:
    goals = [g for g in s["goals"] if g["status"] != "archived"]
    if not goals:
        return (
            "مفيش أهداف مسجلة. حط هدف واحد بتاريخ واضح، وأقسمه لمراحل، وأنا أحسبلك سرعتك وهل هتوصل في الوقت."
            if lang == "ar"
            else "No goals recorded yet. Add one goal with a real target date and a couple of milestones, and I will track whether your pace gets you there."
        )
    behind = [g for g in goals if g["on_track"] is False]
    done = [g for g in goals if g["progress"] >= 100]
    lines = []
    if lang == "ar":
        if done:
            lines.append(f"خلصت {len(done)} هدف: " + "، ".join(g["title"] for g in done[:3]) + ".")
        for g in goals[:3]:
            if g["days_left"] is not None:
                status = "في الطريق" if g["on_track"] else "متأخر عن الخطة"
                lines.append(f"{g['title']}: {g['progress']}% وفاضل {g['days_left']} يوم — {status}.")
            else:
                lines.append(f"{g['title']}: {g['progress']}% (من غير تاريخ مستهدف).")
        if behind:
            g = behind[0]
            lines.append(f"أكتر هدف محتاج دفعة هو «{g['title']}»: بالسرعة الحالية توصل {g['projected_finish']}.")
    else:
        if done:
            lines.append(f"{len(done)} goal(s) complete: " + ", ".join(g["title"] for g in done[:3]) + ".")
        for g in goals[:3]:
            if g["days_left"] is not None:
                status = "on track" if g["on_track"] else "behind plan"
                lines.append(f"{g['title']}: {g['progress']}%, {g['days_left']} days left - {status}.")
            else:
                lines.append(f"{g['title']}: {g['progress']}% (no target date).")
        if behind:
            g = behind[0]
            lines.append(f"The goal that needs attention is \"{g['title']}\": at this pace you finish on {g['projected_finish']}.")
    return "\n".join(lines)


def _answer_habits(s: dict, lang: str) -> str:
    h = s["habits"]
    if not h["habits"]:
        return (
            "مفيش عادات متسجلة. ابدأ بعادة واحدة صغيرة، سجّلها يومياً، وأنا أوريك الالتزام والـstreak."
            if lang == "ar"
            else "No habits yet. Start with one small habit, log it daily, and I will show your consistency and streaks."
        )
    lines = []
    best = max(h["habits"], key=lambda x: x["completion_rate_30d"])
    if lang == "ar":
        lines.append(f"متوسط الالتزام آخر ٣٠ يوم: {_pct(h['average_rate'])}.")
        lines.append(f"أقوى عادة: {best['name']} بـ{_pct(best['completion_rate_30d'])} وسلسلة {best['current_streak']} يوم.")
        if h["weakest"]:
            weak = next(x for x in h["habits"] if x["name"] == h["weakest"])
            lines.append(f"أضعف عادة: {weak['name']} بـ{_pct(weak['completion_rate_30d'])} — خليها أصغر عشان تلتزم.")
        if h["total_today"]:
            lines.append(f"النهاردة: {h['done_today']} من {h['total_today']}.")
    else:
        lines.append(f"30-day consistency: {_pct(h['average_rate'])}.")
        lines.append(f"Strongest habit: {best['name']} at {_pct(best['completion_rate_30d'])} with a {best['current_streak']}-day streak.")
        if h["weakest"]:
            weak = next(x for x in h["habits"] if x["name"] == h["weakest"])
            lines.append(f"Weakest: {weak['name']} at {_pct(weak['completion_rate_30d'])} - make it smaller so it sticks.")
        if h["total_today"]:
            lines.append(f"Today: {h['done_today']} of {h['total_today']}.")
    return "\n".join(lines)


def _answer_time(s: dict, lang: str) -> str:
    t = s["tasks"]
    lines = []
    if lang == "ar":
        lines.append(f"عندك {t['open']} مهمة مفتوحة، {t['due_this_week']} منهم هذا الأسبوع.")
        if t["overdue"]:
            lines.append(f"{t['overdue']} متأخرة — دي اللي بتاكل وقت من غير ما تحس.")
        lines.append(
            f"نسبة إنجاز آخر ٧ أيام {_pct(t['completion_rate_7d'])}."
            if t["completion_rate_7d"] is not None
            else "لسه مفيش مهام كفاية لحساب نسبة إنجاز أسبوعية."
        )
        lines.append("لو عايز توزيع أحسن: قفل المتأخر الأول، وبعدين خد مهمة واحدة عالية الأولوية في أول ساعتين من يومك.")
    else:
        lines.append(f"{t['open']} open tasks, {t['due_this_week']} of them this week.")
        if t["overdue"]:
            lines.append(f"{t['overdue']} overdue - those quietly eat your time.")
        lines.append(
            f"7-day completion rate is {_pct(t['completion_rate_7d'])}."
            if t["completion_rate_7d"] is not None
            else "Not enough tasks yet to compute a weekly completion rate."
        )
        lines.append("For a better split: clear the overdue first, then take one high-priority task in your first two hours.")
    return "\n".join(lines)


def _answer_summary(s: dict, lang: str) -> str:
    t, f, h = s["tasks"], s["finance"], s["habits"]
    cur = s["user"]["currency"]
    if lang == "ar":
        parts = [
            f"ملخص سريع: {t['open']} مهمة مفتوحة ({t['due_today']} النهاردة، {t['overdue']} متأخرة).",
            f"مصاريف الشهر {_money(f['month_expense'], cur, lang)} والصافي {_money(f['month_net'], cur, lang)}.",
        ]
        if h["total_today"]:
            parts.append(f"العادات {h['done_today']}/{h['total_today']} النهاردة.")
        if s["goals"]:
            active = [g for g in s["goals"] if g["status"] == "active"]
            if active:
                parts.append(f"عندك {len(active)} هدف شغال، أولهم «{active[0]['title']}» على {active[0]['progress']}%.")
        parts.append("اسألني عن أي جزء وأفصّله بالأرقام.")
        return "\n".join(parts)

    parts = [
        f"Quick read: {t['open']} open tasks ({t['due_today']} today, {t['overdue']} overdue).",
        f"This month's spending is {_money(f['month_expense'], cur, lang)} with a net of {_money(f['month_net'], cur, lang)}.",
    ]
    if h["total_today"]:
        parts.append(f"Habits today: {h['done_today']}/{h['total_today']}.")
    if s["goals"]:
        active = [g for g in s["goals"] if g["status"] == "active"]
        if active:
            parts.append(f"{len(active)} active goal(s), leading with \"{active[0]['title']}\" at {active[0]['progress']}%.")
    parts.append("Ask me about any part and I will break it down with the numbers.")
    return "\n".join(parts)


COMPOSERS = {
    "plan_day": _answer_plan_day,
    "spending": _answer_spending,
    "priorities": _answer_priorities,
    "goals": _answer_goals,
    "habits": _answer_habits,
    "time": _answer_time,
    "summary": _answer_summary,
}


def _used_points(s: dict, intent: str, lang: str) -> list[str]:
    t, f, h = s["tasks"], s["finance"], s["habits"]
    cur = s["user"]["currency"]
    if lang == "ar":
        points = [f"{t['open']} مهمة مفتوحة", f"{t['due_today']} مستحقة اليوم"]
        if intent in ("spending", "summary"):
            points += [f"مصاريف الشهر {_money(f['month_expense'], cur, lang)}", f"{len(f['categories'])} بند مصاريف"]
        if intent in ("habits", "summary") and h["total_today"]:
            points.append(f"{h['total_today']} عادة")
        if intent == "goals":
            points.append(f"{len(s['goals'])} هدف")
        return points
    points = [f"{t['open']} open tasks", f"{t['due_today']} due today"]
    if intent in ("spending", "summary"):
        points += [f"{_money(f['month_expense'], cur, lang)} spent this month", f"{len(f['categories'])} expense categories"]
    if intent in ("habits", "summary") and h["total_today"]:
        points.append(f"{h['total_today']} habits")
    if intent == "goals":
        points.append(f"{len(s['goals'])} goals")
    return points


def _suggestions(lang: str) -> list[str]:
    if lang == "ar":
        return ["نظم يومي", "حلل مصاريفي الشهر ده", "أبدأ بإيه؟", "أنا بتقدم في أهدافي؟"]
    return ["Plan my day", "Analyse this month's spending", "What should I start with?", "Am I on track with my goals?"]


def answer(question: str, snapshot: dict, lang: str | None = None) -> dict:
    lang = lang or snapshot.get("user", {}).get("language", "en")
    lang = "ar" if lang == "ar" else "en"
    intent = detect_intent(question)
    reply = COMPOSERS[intent](snapshot, lang)
    return {
        "reply": reply,
        "intent": intent,
        "used": _used_points(snapshot, intent, lang),
        "suggestions": _suggestions(lang),
    }
