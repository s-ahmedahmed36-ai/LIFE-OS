"""Goal progress is derived, not hand-typed.

If a goal has milestones, progress is the share of milestones done.
If it has no milestones but has linked tasks, it is the share of tasks done.
With neither, the number the user typed is kept.
"""
from app.models import Goal


def recompute_goal_progress(goal: Goal) -> int:
    milestones = goal.milestones or []
    if milestones:
        done = sum(1 for m in milestones if m.is_done)
        pct = round(done / len(milestones) * 100)
    else:
        tasks = [t for t in (goal.tasks or [])]
        if tasks:
            done = sum(1 for t in tasks if t.status == "done")
            pct = round(done / len(tasks) * 100)
        else:
            return goal.progress

    goal.progress = max(0, min(100, pct))
    if goal.progress >= 100 and goal.status == "active":
        goal.status = "completed"
    elif goal.progress < 100 and goal.status == "completed":
        goal.status = "active"
    return goal.progress
