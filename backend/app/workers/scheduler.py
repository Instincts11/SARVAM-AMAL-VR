"""Runs automations and delivers reminders.

Each occurrence is claimed by inserting a row with a unique key, so overlapping ticks,
restarts or a second server cannot run the same occurrence twice.
"""

import asyncio
import hashlib
import logging
import time as clock
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError

from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.observe import metrics
from ..execution import engine
from ..execution.activity import record
from ..execution.documents import render_pdf
from ..models import (
    ActivityLog, Automation, AutomationRun, Execution, GeneratedFile, Notification, Reminder, Task, User, now,
)

log = logging.getLogger("saksham.scheduler")
last_tick = {"at": clock.time()}
metrics.gauges["saksham_scheduler_seconds_since_tick"] = lambda: clock.time() - last_tick["at"]


def next_occurrence(trigger: dict, tz: str, after: datetime | None = None) -> datetime | None:
    if trigger["type"] == "task_done":
        return None
    zone = ZoneInfo(tz)
    local = (after or now()).astimezone(zone)
    at = time.fromisoformat(trigger["time"])
    if trigger["type"] == "once":
        when = datetime.combine(datetime.fromisoformat(trigger["date"]).date(), at, zone)
        return when if when > local else None
    for n in range(9):
        day = local.date() + timedelta(days=n)
        when = datetime.combine(day, at, zone)
        if when > local and (trigger["type"] == "daily" or day.weekday() == trigger["weekday"]):
            return when
    return None


def _notify(db, user: User, kind: str, title: str, link: str = "") -> None:
    if user.preferences and user.preferences.notifications.get(kind, True):
        db.add(Notification(user_id=user.id, kind=kind, title=title[:300], link=link))


def _condition_met(db, a: Automation) -> tuple[bool, str]:
    c = a.condition_config or {"type": "always"}
    if c["type"] == "always":
        return True, ""
    q = select(func.count()).select_from(Task).where(Task.user_id == a.user_id, Task.status != "done")
    if c["type"] == "overdue_at_least":
        q = q.where(Task.due_at < now())
    n = db.scalar(q)
    return n >= c["count"], f"Condition not met: {n} tasks, needs {c['count']}"


def run_automation(db, a: Automation, occurrence: str) -> AutomationRun | None:
    run = AutomationRun(automation_id=a.id, occurrence_key=occurrence)
    db.add(run)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return None  # already claimed
    user = db.get(User, a.user_id)
    try:
        met, why = _condition_met(db, a)
        if not met:
            run.status, run.summary = "skipped", why
        else:
            run.summary, run.file_id = _perform(db, a, user)
            run.status = "done"
        record(db, user.id, "automation_run", f"{a.name}: {run.summary}")
        if met:
            _notify(db, user, "automations", f"{a.name}: {run.summary}", "/automations")
        run.completed_at = now()
        db.commit()
    except Exception as exc:
        log.exception("automation failed id=%s", a.id)
        db.rollback()
        run.status, run.error, run.completed_at = "failed", "This automation could not finish.", now()
        record(db, user.id, "automation_run", f"{a.name} failed", status="error", error=type(exc).__name__)
        _notify(db, user, "failures", f"{a.name} could not finish", "/automations")
        db.commit()
    return run


def _perform(db, a: Automation, user: User):
    action = a.action_config
    if action["type"] == "create_task":
        db.add(Task(user_id=user.id, title=action["title"], category="automation"))
        return f"Added the task “{action['title']}”", None
    if action["type"] == "reminder":
        _notify(db, user, "reminders", action["title"], "/tasks")
        return f"Reminded you: {action['title']}", None
    return _report(db, user)


def _report(db, user: User):
    """A PDF of the last seven days, counted from the user's own records."""
    zone, since = ZoneInfo(user.timezone), now() - timedelta(days=7)
    done = db.scalars(select(Task).where(Task.user_id == user.id, Task.completed_at > since)
                      .order_by(Task.completed_at)).all()
    due = db.scalars(select(Task).where(Task.user_id == user.id, Task.status != "done").order_by(
        Task.due_at.is_(None), Task.due_at).limit(25)).all()
    finished = db.scalar(select(func.count()).select_from(Execution).where(
        Execution.user_id == user.id, Execution.completed_at > since, Execution.status == "completed",
        Execution.workflow != "none"))
    events = db.scalar(select(func.count()).select_from(ActivityLog).where(
        ActivityLog.user_id == user.id, ActivityLog.created_at > since))
    content = render_pdf({
        "title": "Activity report", "subtitle": user.name,
        "meta": [["Period", f"{since.astimezone(zone):%d/%m/%Y} to {now().astimezone(zone):%d/%m/%Y}"],
                 ["Tasks completed", str(len(done))], ["AI jobs completed", str(finished)],
                 ["Recorded actions", str(events)]],
        "sections": [
            {"heading": "Completed", "paragraphs": [] if done else ["No tasks were completed in this period."],
             "bullets": [t.title for t in done]},
            {"heading": "Still open", "paragraphs": [] if due else ["Nothing is open."],
             "bullets": [t.title + (f" (due {t.due_at.astimezone(zone):%d/%m/%Y})" if t.due_at else "") for t in due]},
        ]})
    f = GeneratedFile(user_id=user.id, filename=f"activity-report-{now().astimezone(zone):%Y-%m-%d}.pdf",
                      file_type="pdf", size=len(content), sha256=hashlib.sha256(content).hexdigest(), content=content,
                      verification_status="verified" if content.startswith(b"%PDF") else "failed")
    db.add(f)
    db.flush()
    return f"Report ready: {len(done)} tasks completed", f.id


def on_task_status(db, user_id, task: Task, status: str) -> None:
    """Internal event trigger. Automation tasks do not trigger automations, so loops cannot form."""
    if status != "done" or task.category == "automation":
        return
    rows = db.scalars(select(Automation).where(Automation.user_id == user_id, Automation.enabled)).all()
    for a in rows:
        t = a.trigger_config
        if t["type"] == "task_done" and t.get("contains", "").casefold() in task.title.casefold():
            run_automation(db, a, f"task:{task.id}")


def tick() -> None:
    with SessionLocal() as db:
        due = db.scalars(select(Automation).where(Automation.enabled, Automation.next_run_at <= now()).limit(50)).all()
        for a in due:
            occurrence = a.next_run_at
            user = db.get(User, a.user_id)
            a.next_run_at = next_occurrence(a.trigger_config, user.timezone)
            if a.trigger_config["type"] == "once":
                a.enabled = False
            run_automation(db, a, f"time:{occurrence.isoformat()}")
        for r in db.scalars(select(Reminder).where(Reminder.status == "scheduled", Reminder.due_at <= now()).limit(100)).all():
            won = db.execute(update(Reminder).where(Reminder.id == r.id, Reminder.status == "scheduled")
                             .values(status="sent")).rowcount
            if won:
                _notify(db, db.get(User, r.user_id), "reminders", r.title, "/tasks")
        db.commit()


async def loop() -> None:
    from ..api.auth import purge_expired

    n = 0
    while True:
        try:
            await asyncio.to_thread(tick)
            await asyncio.to_thread(engine.recover)
            last_tick["at"] = clock.time()
            if n % 180 == 0:
                await asyncio.to_thread(_purge, purge_expired)
        except Exception:
            log.exception("scheduler tick failed")
        n += 1
        await asyncio.sleep(get_settings().scheduler_interval_seconds)


def _purge(fn) -> None:
    with SessionLocal() as db:
        fn(db)
