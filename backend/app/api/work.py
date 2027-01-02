"""Tasks, automations, templates, activity, notifications, overview and public endpoints."""

import hashlib
import json
import secrets
import time
import uuid
from datetime import date as calendar_date
from datetime import datetime, timedelta
from pathlib import Path
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from fastapi import APIRouter, HTTPException, Query, Request, Response
from fastapi.responses import JSONResponse
from pydantic import Field, StringConstraints, field_validator, model_validator
from sqlalchemy import func, select, update
from sqlalchemy.exc import SQLAlchemyError

from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.observe import metrics
from ..core.security import CurrentUser, Db, client_ip, limiter
from ..execution.activity import record
from ..execution.workflows import WORKFLOWS
from ..integrations.sarvam import CallContext, cache_put, sarvam
from ..languages import LANGUAGES
from ..models import (
    ActivityLog, Automation, AutomationRun, Execution, GeneratedFile, IntegrationEvent, Notification, Reminder,
    SarvamCache, Task, now,
)
from ..workers.scheduler import last_tick, next_occurrence, run_automation
from .common import Body, dump, execution_brief, file_out, own

router = APIRouter(prefix="/api", tags=["work"])


def task_out(t: Task) -> dict:
    return dump(t, "id", "title", "description", "category", "priority", "status", "due_at", "position", "parent_id",
                "depends_on_id", "execution_id", "conversation_id", "created_at", "completed_at")


# ---- tasks ----------------------------------------------------------------------------------------------


def Text(most: int):
    """Text that has to say something: spaces alone do not count."""
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=most)]


def _sensible(value: datetime | None) -> datetime | None:
    if value and not 2000 <= value.year <= 2100:
        raise ValueError("Choose a date between 2000 and 2100.")
    return value


class TaskIn(Body):
    title: Text(300)
    description: str = Field("", max_length=4000)
    category: str = Field("general", max_length=40)
    priority: Literal["low", "medium", "high"] = "medium"
    status: Literal["todo", "in_progress", "done"] = "todo"
    due_at: datetime | None = None
    parent_id: uuid.UUID | None = None
    _due = field_validator("due_at")(_sensible)


class TaskPatch(Body):
    title: Text(300) | None = None
    description: str | None = Field(None, max_length=4000)
    category: str | None = Field(None, max_length=40)
    priority: Literal["low", "medium", "high"] | None = None
    status: Literal["todo", "in_progress", "done"] | None = None
    due_at: datetime | None = None
    _due = field_validator("due_at")(_sensible)


def _aware(value: datetime | None, user) -> datetime | None:
    return value.replace(tzinfo=ZoneInfo(user.timezone)) if value and value.tzinfo is None else value


@router.get("/tasks")
def tasks(user: CurrentUser, db: Db):
    rows = db.scalars(select(Task).where(Task.user_id == user.id)
                      .order_by(Task.due_at.is_(None), Task.due_at, Task.position).limit(1000))
    return [task_out(t) for t in rows]


@router.post("/tasks", status_code=201)
def create_task(body: TaskIn, user: CurrentUser, db: Db):
    if body.parent_id:
        own(db, Task, body.parent_id, user)
    t = Task(user_id=user.id, **(body.model_dump() | {"due_at": _aware(body.due_at, user)}))
    db.add(t)
    record(db, user.id, "task_created", f"Task added: {body.title}")
    db.commit()
    return task_out(t)


@router.patch("/tasks/{tid}")
def update_task(tid: uuid.UUID, body: TaskPatch, user: CurrentUser, db: Db):
    t = own(db, Task, tid, user)
    changes = body.model_dump(exclude_unset=True)
    if "due_at" in changes:
        changes["due_at"] = _aware(changes["due_at"], user)
    if (status := changes.get("status")) and status != t.status:
        t.completed_at = now() if status == "done" else None
        record(db, user.id, "task_done" if status == "done" else "task_updated",
               f"{'Completed' if status == 'done' else 'Updated'}: {t.title}")
        from ..workers.scheduler import on_task_status

        db.flush()
        on_task_status(db, user.id, t, status)
    for k, v in changes.items():
        if v is not None or k == "due_at":
            setattr(t, k, v)
    db.commit()
    return task_out(t)


@router.delete("/tasks/{tid}", status_code=204)
def delete_task(tid: uuid.UUID, user: CurrentUser, db: Db):
    t = own(db, Task, tid, user)
    record(db, user.id, "task_deleted", f"Task deleted: {t.title}")
    db.delete(t)
    db.commit()


# ---- overview ---------------------------------------------------------------------------------------------


@router.get("/overview")
def overview(user: CurrentUser, db: Db):
    """Every number is counted from the user's own records."""
    tz = ZoneInfo(user.timezone)
    today = datetime.now(tz).replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow = today + timedelta(days=1)
    mine = select(func.count()).select_from(Task).where(Task.user_id == user.id)
    is_open = Task.status != "done"
    counts = {
        "completed": db.scalar(mine.where(Task.status == "done")),
        "active": db.scalar(mine.where(is_open)),
        "overdue": db.scalar(mine.where(is_open, Task.due_at < now())),
        "awaiting": db.scalar(select(func.count()).select_from(Execution).where(
            Execution.user_id == user.id, Execution.status.in_(("awaiting_approval", "needs_clarification")))),
    }
    mine_tasks = select(Task).where(Task.user_id == user.id, is_open)
    due_today = db.scalars(mine_tasks.where(Task.due_at >= today, Task.due_at < tomorrow).order_by(Task.due_at)).all()
    upcoming = db.scalars(mine_tasks.where(Task.due_at >= now()).order_by(Task.due_at).limit(5)).all()
    due_tomorrow = db.scalars(mine_tasks.where(Task.due_at >= tomorrow, Task.due_at < tomorrow + timedelta(days=1))
                              .order_by(Task.due_at)).all()
    reminders = db.scalars(select(Reminder).where(Reminder.user_id == user.id, Reminder.due_at >= today,
                                                  Reminder.due_at < tomorrow).order_by(Reminder.due_at)).all()
    running = db.scalars(select(Execution).where(
        Execution.user_id == user.id, Execution.status.not_in(("completed", "cancelled")))
        .order_by(Execution.created_at.desc()).limit(6)).all()
    files = db.scalars(select(GeneratedFile).where(GeneratedFile.user_id == user.id)
                       .order_by(GeneratedFile.created_at.desc()).limit(5)).all()
    noticed = []
    if counts["overdue"]:
        noticed.append({"kind": "overdue", "count": counts["overdue"], "link": "/tasks"})
    if counts["awaiting"]:
        noticed.append({"kind": "awaiting", "count": counts["awaiting"], "link": "#in-progress"})
    if due_tomorrow:
        noticed.append({"kind": "tomorrow", "count": len(due_tomorrow), "title": due_tomorrow[0].title, "link": "/tasks"})
    return {"counts": counts, "today": [task_out(t) for t in due_today], "upcoming": [task_out(t) for t in upcoming],
            "reminders": [dump(x, "id", "title", "due_at", "status") for x in reminders],
            "running": [execution_brief(e) for e in running], "files": [file_out(f) for f in files], "noticed": noticed}


# ---- templates ----------------------------------------------------------------------------------------------


@router.get("/templates")
def templates():
    return [{"key": w.key, "name": w.name, "category": w.category, "purpose": w.purpose,
             "required": [f.label for f in w.fields if f.required and f.assumption is None],
             "optional": [f.label for f in w.fields if not f.required or f.assumption is not None]}
            for w in WORKFLOWS.values()]


@router.get("/languages")
def languages():
    return [{"code": c, "name": n, "native": v, "voice": bool(s)} for c, (n, v, s) in LANGUAGES.items()]


UI_STRINGS: list[str] = json.loads((Path(__file__).parents[1] / "ui_strings.json").read_text(encoding="utf8"))
UI_STRINGS += dict.fromkeys(f.label for w in WORKFLOWS.values() for f in w.fields if f.label not in UI_STRINGS)
# Short English words that translate badly on their own are sent as a plainer phrase. "Quotation" always comes
# back as words quoted from a book, so it stays in English, as businesses write it.
PLAINER = {"Study plan": "Exam study timetable", "Open": "Not finished", "Due today": "To finish today",
           "Finish by": "Finish date", "Valid for (days)": "Validity in days", "Price each (₹)": "Price of one (₹)",
           "Quotation": "", "Item": "Item name"}


@router.get("/ui/{code}")
def interface_text(code: str, user: CurrentUser, response: Response, db: Db):
    """The interface itself, translated by Sarvam in small batches and cached for everyone."""
    if code not in LANGUAGES:
        raise HTTPException(404, "Unknown language.")
    db.close()
    sent = {s: PLAINER.get(s, s) for s in UI_STRINGS}
    said = sarvam.translate_lines(CallContext(), [x for x in sent.values() if x], code, "Translate the interface")
    out = {s: said[x] for s, x in sent.items() if x and said[x] != x}
    response.headers["Cache-Control"] = "private, max-age=3600"
    return out


# ---- automations ---------------------------------------------------------------------------------------------


class Trigger(Body):
    type: Literal["daily", "weekly", "once", "task_done"]
    time: str = Field("09:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    weekday: int = Field(0, ge=0, le=6)
    date: str | None = Field(None, pattern=r"^\d{4}-\d\d-\d\d$")
    contains: str = Field("", max_length=100)

    @model_validator(mode="after")
    def needs_date(self):
        if self.type == "once" and not self.date:
            raise ValueError("Choose a date")
        if self.date:
            try:
                calendar_date.fromisoformat(self.date)
            except ValueError:
                raise ValueError("That date does not exist") from None
        return self


class Condition(Body):
    type: Literal["always", "open_tasks_at_least", "overdue_at_least"] = "always"
    count: int = Field(1, ge=1, le=1000)


class Action(Body):
    type: Literal["create_task", "reminder", "activity_report"]
    title: str = Field("", max_length=200)

    @model_validator(mode="after")
    def needs_title(self):
        if self.type != "activity_report" and not self.title.strip():
            raise ValueError("Give it a title")
        return self


class AutomationIn(Body):
    name: Text(160)
    trigger: Trigger
    condition: Condition = Condition()
    action: Action


def automation_out(db, a: Automation) -> dict:
    runs = db.scalars(select(AutomationRun).where(AutomationRun.automation_id == a.id)
                      .order_by(AutomationRun.started_at.desc()).limit(8)).all()
    return dump(a, "id", "name", "enabled", "next_run_at", "created_at") | {
        "trigger": a.trigger_config, "condition": a.condition_config, "action": a.action_config,
        "runs": [dump(r, "id", "status", "summary", "error", "file_id", "started_at", "completed_at") for r in runs]}


@router.get("/automations")
def automations(user: CurrentUser, db: Db):
    rows = db.scalars(select(Automation).where(Automation.user_id == user.id).order_by(Automation.created_at.desc()))
    return [automation_out(db, a) for a in rows]


@router.post("/automations", status_code=201)
def create_automation(body: AutomationIn, user: CurrentUser, db: Db):
    if db.scalar(select(func.count()).select_from(Automation).where(Automation.user_id == user.id)) >= 20:
        raise HTTPException(409, "You can have up to 20 automations.")
    # Created switched off. Turning it on is a separate, explicit decision.
    a = Automation(user_id=user.id, name=body.name, trigger_config=body.trigger.model_dump(),
                   condition_config=body.condition.model_dump(), action_config=body.action.model_dump())
    db.add(a)
    record(db, user.id, "automation_created", f"Automation created: {body.name}")
    db.commit()
    return automation_out(db, a)


class Toggle(Body):
    enabled: bool


@router.patch("/automations/{aid}")
def toggle(aid: uuid.UUID, body: Toggle, user: CurrentUser, db: Db):
    a = own(db, Automation, aid, user)
    a.enabled = body.enabled
    a.next_run_at = next_occurrence(a.trigger_config, user.timezone) if body.enabled else None
    if body.enabled and a.trigger_config["type"] == "once" and a.next_run_at is None:
        raise HTTPException(422, "That date and time have already passed.")
    record(db, user.id, "automation_on" if body.enabled else "automation_off",
           f"Automation {'switched on' if body.enabled else 'paused'}: {a.name}")
    db.commit()
    return automation_out(db, a)


@router.post("/automations/{aid}/run")
def run_now(aid: uuid.UUID, user: CurrentUser, db: Db):
    limiter.check(f"automation:{user.id}", 10, 300)
    a = own(db, Automation, aid, user)
    run_automation(db, a, f"manual:{uuid.uuid4()}")
    return automation_out(db, a)


@router.delete("/automations/{aid}", status_code=204)
def delete_automation(aid: uuid.UUID, user: CurrentUser, db: Db):
    a = own(db, Automation, aid, user)
    record(db, user.id, "automation_deleted", f"Automation deleted: {a.name}")
    db.delete(a)
    db.commit()


# ---- activity, notifications, Sarvam usage -----------------------------------------------------------------------


@router.get("/activity")
def activity(user: CurrentUser, db: Db, status: str = "", tool: str = "", days: int = 0, before: int = 0,
             limit: Annotated[int, Query(ge=1)] = 50):
    q = select(ActivityLog).where(ActivityLog.user_id == user.id)
    if status:
        q = q.where(ActivityLog.status == status)
    if tool:
        q = q.where(ActivityLog.tool_name == tool)
    if days:
        q = q.where(ActivityLog.created_at > now() - timedelta(days=min(days, 3650)))
    if before:
        q = q.where(ActivityLog.id < before)
    rows = db.scalars(q.order_by(ActivityLog.id.desc()).limit(min(limit, 100))).all()

    def count(model, *where):
        return db.scalar(select(func.count()).select_from(model).where(model.user_id == user.id, *where))

    zone, daily = ZoneInfo(user.timezone), []
    today = datetime.now(zone).date()
    stamps = db.scalars(select(Task.completed_at).where(
        Task.user_id == user.id, Task.completed_at > now() - timedelta(days=15))).all()
    done = [t.astimezone(zone).date() for t in stamps]
    for n in range(13, -1, -1):
        d = today - timedelta(days=n)
        daily.append({"date": d.isoformat(), "completed": done.count(d)})
    return {
        "daily": daily,
        "summary": {"tasks_created": count(Task), "tasks_completed": count(Task, Task.status == "done"),
                    "failed": count(Execution, Execution.status == "failed"), "files": count(GeneratedFile),
                    "automation_runs": db.scalar(select(func.count()).select_from(AutomationRun).join(
                        Automation, Automation.id == AutomationRun.automation_id).where(Automation.user_id == user.id))},
        "events": [dump(e, "id", "event_type", "status", "tool_name", "summary", "meta", "execution_id", "created_at")
                   for e in rows]}


@router.get("/notifications")
def notifications(user: CurrentUser, db: Db):
    rows = db.scalars(select(Notification).where(Notification.user_id == user.id)
                      .order_by(Notification.created_at.desc()).limit(30))
    return [dump(n, "id", "kind", "title", "link", "read", "created_at") for n in rows]


@router.post("/notifications/read", status_code=204)
def read_notifications(user: CurrentUser, db: Db):
    db.execute(update(Notification).where(Notification.user_id == user.id).values(read=True))
    db.commit()


@router.get("/sarvam")
def sarvam_usage(user: CurrentUser, db: Db):
    """The signed-in user's own recorded requests to Sarvam."""
    rows = db.execute(select(
        IntegrationEvent.product, IntegrationEvent.status, func.count(), func.avg(IntegrationEvent.latency_ms),
        func.max(IntegrationEvent.created_at), func.sum(IntegrationEvent.input_tokens),
        func.sum(IntegrationEvent.output_tokens), func.sum(IntegrationEvent.cost_inr)).where(IntegrationEvent.user_id == user.id)
        .group_by(IntegrationEvent.product, IntegrationEvent.status)).all()
    products: dict[str, dict] = {}
    tokens, cost = 0, 0.0
    for product, status, n, latency, _, tokens_in, tokens_out, spent in rows:
        tokens += (tokens_in or 0) + (tokens_out or 0)
        cost += spent or 0
        p = products.setdefault(product, {"product": product, "ok": 0, "error": 0, "latency_ms": None})
        p[status] = n
        if status == "ok":
            p["latency_ms"] = round(latency)
    recent = db.scalars(select(IntegrationEvent).where(IntegrationEvent.user_id == user.id)
                        .order_by(IntegrationEvent.created_at.desc()).limit(40)).all()
    return {"connected": sarvam.configured, "products": list(products.values()), "tokens": tokens,
            "cost_inr": round(cost, 2),
            "recent": [dump(e, "id", "product", "model", "purpose", "status", "http_status", "latency_ms",
                            "request_id", "execution_id", "created_at") for e in recent]}


# ---- public ---------------------------------------------------------------------------------------------------------

DEMO_LINE = "Hello! What work can I help you with today?"


@router.get("/public/demo/{code}")
def demo_text(code: str, request: Request):
    """One fixed sentence per language, cached, so a public page cannot spend credits without limit."""
    if code not in LANGUAGES:
        raise HTTPException(404, "Unknown language.")
    limiter.check(f"demo:{client_ip(request)}", 300, 600)
    return {"text": sarvam.translate(CallContext(), DEMO_LINE, code, purpose="Language demo", formal=True), "language": code}


@router.get("/public/demo/{code}/audio")
def demo_audio(code: str, request: Request):
    if code not in LANGUAGES:
        raise HTTPException(404, "Unknown language.")
    limiter.check(f"demo:{client_ip(request)}", 300, 600)
    text = sarvam.translate(CallContext(), DEMO_LINE, code, purpose="Language demo", formal=True)
    key = hashlib.sha256(f"audio|{code}|{text}".encode()).hexdigest()
    with SessionLocal() as db:
        hit = db.get(SarvamCache, key)
        audio = hit.audio if hit else None
    if audio is None:
        audio = sarvam.speak(CallContext(), text, code)
        cache_put(key, audio=audio)
    return Response(audio, media_type="audio/wav", headers={"Cache-Control": "public, max-age=86400"})


@router.get("/live")
def live():
    """The process answers. A host should restart it if this fails."""
    return {"status": "ok"}


@router.get("/ready")
def ready():
    """Whether to send people here. False while the database is away or the scheduler has stopped."""
    checks = {"database": False, "sarvam_key": sarvam.configured}
    try:
        with SessionLocal() as db:
            db.execute(select(1))
        checks["database"] = True
    except SQLAlchemyError:
        pass
    if get_settings().run_scheduler:
        checks["scheduler"] = time.time() - last_tick["at"] < 180
    # Without a Sarvam key people can still reach their finished work, so that alone does not take the server out.
    ok = all(v for k, v in checks.items() if k != "sarvam_key")
    return JSONResponse({"status": "ready" if ok else "not_ready", "checks": checks}, 200 if ok else 503)


@router.get("/metrics", include_in_schema=False)
def read_metrics(request: Request):
    s = get_settings()
    given = request.headers.get("authorization", "")
    if s.metrics_token:
        if not secrets.compare_digest(given.encode(), f"Bearer {s.metrics_token}".encode()):
            raise HTTPException(401, "A metrics token is needed.")
    elif s.is_production:
        raise HTTPException(404, "Not Found")
    return Response(metrics.render(), media_type="text/plain; version=0.0.4")


@router.get("/health")
def health(db: Db):
    db.execute(select(1))
    return {"status": "ok", "environment": get_settings().environment, "sarvam_configured": sarvam.configured}
