"""The task lifecycle. Every state lives in the database, so a crash or refresh loses nothing.

understanding → needs_clarification → awaiting_approval → executing → verifying → completed
                                                              └→ failed (safe to retry) · cancelled
"""

import logging
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import func, or_, select, update

from ..ai.understanding import understand
from ..compliance import review, seller_of
from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.observe import metrics
from ..integrations.sarvam import CallContext, SarvamError, sarvam
from ..models import Approval, Conversation, Execution, ExecutionStep, Message, Notification, Upload, User, now
from . import lease
from .activity import record
from .calc import rupees, study_schedule, tax_lines
from .receipt import plan_version
from .tools import TOOLS, Run, ToolError, compose, totals_of
from .workflows import WORKFLOWS, BadValue, coerce, is_complete, missing_fields, values

log = logging.getLogger("saksham.engine")
pool = ThreadPoolExecutor(max_workers=6, thread_name_prefix="engine")
BUSY = ("understanding", "executing", "verifying")
MAX_RECOVERIES = 3
_waiting: dict[uuid.UUID, int] = {}  # jobs handed to this server's pool and not finished yet
_waiting_lock = threading.Lock()
metrics.gauges["saksham_jobs_unfinished"] = lambda: sum(_waiting.values())
ACTIVE = ("understanding", "needs_clarification", "awaiting_approval", "executing", "verifying")


class EngineError(Exception):
    pass


class Overloaded(Exception):
    """Too much is running already. The message is safe to show."""


def check_capacity(db, user_id: uuid.UUID) -> None:
    """Say no before accepting work, so that a task which was accepted is always done."""
    s = get_settings()
    if sum(_waiting.values()) >= s.max_jobs_waiting:
        raise Overloaded("SAKSHAM is very busy. Try again in a minute.")
    mine = db.scalar(select(func.count()).select_from(Execution).where(
        Execution.user_id == user_id, Execution.status.in_(BUSY)))
    if mine >= s.max_jobs_per_user:
        raise Overloaded(f"{mine} of your tasks are still running. Wait for one to finish.")


def submit(fn, execution_id: uuid.UUID, *args) -> None:
    with _waiting_lock:
        _waiting[execution_id] = _waiting.get(execution_id, 0) + 1
    pool.submit(_guarded, fn, execution_id, *args)


def stop() -> None:
    """The server is closing. Jobs that have not begun stay in the database for the next server."""
    pool.shutdown(wait=False, cancel_futures=True)


def _guarded(fn, execution_id: uuid.UUID, *args) -> None:
    try:
        with lease.holding(execution_id) as mine:
            if not mine:
                return  # another worker has it, or it was deleted
            with SessionLocal() as db:
                status = db.scalar(select(Execution.status).where(Execution.id == execution_id))
            if status in (("executing", "verifying") if fn is run_job else ("understanding",)):
                _run_safely(fn, execution_id, *args)
    finally:
        with _waiting_lock:
            _waiting[execution_id] -= 1
            if not _waiting[execution_id]:
                del _waiting[execution_id]


def _run_safely(fn, execution_id: uuid.UUID, *args) -> None:
    try:
        fn(execution_id, *args)
    except lease.LeaseLost:
        log.warning("another server took over execution=%s", execution_id)
    except Exception as exc:
        log.exception("engine job failed execution=%s", execution_id)
        with SessionLocal() as db:
            if ex := db.get(Execution, execution_id):
                fail(db, ex, exc.message if isinstance(exc, SarvamError) else
                     "Something went wrong on our side. Nothing was lost, and you can try again.")


def phrase(db, ex: Execution, text: str) -> str:
    """A line in the person's language. Ask for it before changing the status: the page stops refreshing once a
    task settles, so the new status and the message must be saved together."""
    db.commit()  # never hold a write transaction open during a network call
    return sarvam.try_translate(CallContext(ex.user_id, ex.id), text, ex.language)


def say(db, ex: Execution, text: str, kind: str = "text") -> None:
    if ex.conversation_id is None:
        return
    db.add(Message(conversation_id=ex.conversation_id, role="assistant", content=text, original_language=ex.language,
                   meta={"kind": kind, "execution_id": str(ex.id)}))
    db.execute(update(Conversation).where(Conversation.id == ex.conversation_id).values(updated_at=now()))


def fail(db, ex: Execution, message: str) -> None:
    db.rollback()
    ex = db.get(Execution, ex.id, populate_existing=True)
    if ex.status == "cancelled":
        return
    ex.status, ex.error_message = "failed", message
    record(db, ex.user_id, "failed", message, execution=ex, status="error")
    say(db, ex, message, "error")
    db.add(Notification(user_id=ex.user_id, kind="failures", title=f"Needs attention: {ex.title or 'your request'}",
                        link=f"/tasks/{ex.id}/execution"))
    db.commit()


# ---- 1. understand ----------------------------------------------------------------------------


def follow_up_job(execution_id: uuid.UUID, text: str, previous_status: str) -> None:
    """Details added by message or voice. If reading them fails, the task stays where it was."""
    try:
        understand_job(execution_id, text, more=True)
    except SarvamError as exc:
        with SessionLocal() as db:
            ex = db.get(Execution, execution_id)
            if ex.status == "understanding":
                ex.status = previous_status
                say(db, ex, exc.message, "error")
                db.commit()


def understand_job(execution_id: uuid.UUID, text: str, more: bool = False) -> None:
    with SessionLocal() as db:
        ex = db.get(Execution, execution_id)
        user = db.get(User, ex.user_id)
        document = ""
        upload_id = ex.understanding.get("upload_id")
        if upload_id:
            up = db.scalar(select(Upload).where(Upload.id == uuid.UUID(upload_id), Upload.user_id == user.id))
            document = up.text if up and up.status == "ready" else ""
        profile = ", ".join(x for x in (user.profession, user.work_description[:300]) if x)
        tz, lang, only = user.timezone, ex.language, WORKFLOWS.get(ex.workflow) if more or ex.workflow else None
        db.commit()
        reading = understand(CallContext(user.id, ex.id), text, language=lang, tz=tz, profile=profile,
                             document=document, only=only)
        db.refresh(ex)
        if ex.status == "cancelled":
            return
        lease.confirm(db, ex.id)
        if reading["workflow"] == "none":
            line = reading["reply"] or phrase(db, ex, "Tell me what you would like to get done.")
            ex.status, ex.workflow, ex.title, ex.completed_at = "completed", "none", reading["title"][:180], now()
            say(db, ex, line)
            db.commit()
            return
        if not more:
            ex.workflow, ex.title = reading["workflow"], reading["title"] or WORKFLOWS[reading["workflow"]].name
            conv = db.get(Conversation, ex.conversation_id) if ex.conversation_id else None
            if conv and conv.title == "New conversation":
                conv.title = ex.title
        ex.ledger = _merge(ex.ledger, reading["ledger"])
        ex.understanding = {
            "summary": reading["summary"] or ex.understanding.get("summary", ""),
            "rejected": (ex.understanding.get("rejected", []) + reading["rejected"])[-20:],
            "route": reading["route"] or ex.understanding.get("route", {}),
            "document": bool(document), "document_cut": reading.get("document_cut", False),
            "upload_id": upload_id,
        }
        if more:
            ex.instruction = f"{ex.instruction}\n{text}"[:12000]
        record(db, user.id, "clarified" if more else "understood",
               f"Found {len(reading['ledger'])} details" + (f", rejected {len(reading['rejected'])} unproven"
                                                            if reading["rejected"] else ""),
               execution=ex, workflow=ex.workflow)
        advance(db, ex)
        db.commit()


def _merge(old: dict, new: dict) -> dict:
    merged = dict(old)
    for key, entry in new.items():
        if key == "items" and key in merged:
            # "4500 each" said later fills in the price without losing the quantity.
            by_name = {i["name"].casefold(): dict(i) for i in merged[key]["value"]}
            only_one = len(by_name) == 1 and len(entry["value"]) == 1
            for item in entry["value"]:
                name = next(iter(by_name)) if only_one else item["name"].casefold()
                target = by_name.setdefault(name, {"name": item["name"], "quantity": None, "unit_price": None})
                target.update({k: v for k, v in item.items() if v is not None and k != "name"})
            entry = {**entry, "value": list(by_name.values()),
                     "evidence": f"{merged[key].get('evidence', '')} · {entry['evidence']}"}
        merged[key] = entry
    return merged


# ---- 2. clarify and plan ------------------------------------------------------------------------


def conflicts(workflow_key: str, facts: dict, tz: str) -> dict[str, str]:
    """Details that are each fine but cannot work together, or that time has overtaken. Found before approval,
    because a plan that can only fail would leave the person with nothing but "Try again"."""
    today = datetime.now(ZoneInfo(tz)).date()
    for f in WORKFLOWS[workflow_key].fields:
        if f.kind in ("date", "datetime") and facts.get(f.key):
            try:
                coerce(f, facts[f.key], tz)
            except BadValue as exc:
                return {f.key: str(exc)}
    start, end = facts.get("start_date"), facts.get("target_date")
    if start and date.fromisoformat(start) < today - timedelta(days=366):
        return {"start_date": "Choose a start date within the past year."}
    if start and end and date.fromisoformat(end) < date.fromisoformat(start):
        return {"target_date": "The finish date is before the start date."}
    if workflow_key == "study_plan" and facts.get("subjects") and end and facts.get("hours_per_day"):
        try:
            plan = study_schedule(facts["subjects"], today + timedelta(days=1), date.fromisoformat(end),
                                  facts["hours_per_day"], facts.get("days_off", "none"))
        except ValueError:
            return {"target_date": "Every day before this date is a day off. Choose a later date, or fewer days off."}
        covered = {s["subject"] for d in plan["days"] for s in d["sessions"]}
        if left := len(facts["subjects"]) - len(covered):
            return {"target_date": f"There is no room for {left} of your {len(facts['subjects'])} subjects. "
                                   "Choose a later date, more hours or fewer subjects."}
    return {}


def _questions(ex: Execution) -> list[dict]:
    """Required gaps first, then assumptions the user can change. Nothing already known is asked again."""
    wf, out = WORKFLOWS[ex.workflow], []
    ctx = CallContext(ex.user_id, ex.id)

    def tr(text: str) -> str:
        return sarvam.try_translate(ctx, text, ex.language, purpose="Ask in your language") if text else ""

    for f in wf.fields:
        entry = ex.ledger.get(f.key)
        if entry and is_complete(f, entry["value"]) and entry["source"] != "assumed":
            continue
        out.append({
            "key": f.key, "kind": f.kind, "label": tr(f.label), "question": tr(f.question or f.label),
            "hint": tr(f.hint), "required": f.required and f.assumption is None,
            # Names of states stay as they are. Translating each would cost a request for every one.
            "options": [{"value": k, "label": tr(v) if len(f.options) < 9 else v} for k, v in f.options],
            "value": entry["value"] if entry else f.assumption, "assumed": f.assumption is not None,
            "min": f.minimum, "max": f.maximum,
        })
    return sorted(out, key=lambda q: not q["required"])


def _tz(db, ex: Execution) -> str:
    return db.get(User, ex.user_id).timezone


def advance(db, ex: Execution) -> None:
    """Move to questions or to a plan, whichever the facts allow."""
    wf = WORKFLOWS[ex.workflow]
    ledger = dict(ex.ledger)
    for f in wf.fields:
        if f.assumption is not None and f.key not in ledger:
            ledger[f.key] = {"value": f.assumption, "source": "assumed", "evidence": ""}
    ex.ledger = ledger
    missing, clash = missing_fields(wf, ledger), conflicts(ex.workflow, values(ledger), _tz(db, ex))
    db.commit()
    if missing or clash:
        questions = _questions(ex)
        for key, message in clash.items():
            f = wf.field(key)
            questions = [q for q in questions if q["key"] != key]
            questions.insert(0, {"key": key, "kind": f.kind, "label": f.label, "question": message, "hint": "",
                                 "required": True, "options": [], "value": None, "assumed": False,
                                 "min": None, "max": None})
        line = phrase(db, ex, "I can do that. I need a few details first." if len(missing) > 1 or clash else
                      "Almost ready. I need one more detail.")
        ex.questions, ex.status = questions, "needs_clarification"
        record(db, ex.user_id, "asked", f"Asked for {len(missing) or len(clash)} missing details", execution=ex)
        say(db, ex, line, "clarify")
        return
    line = phrase(db, ex, "Here is my plan. Nothing happens until you approve it.")
    ex.questions = []
    _build_plan(db, ex)
    ex.status = "awaiting_approval"
    record(db, ex.user_id, "planned", f"Prepared a plan with {len(wf.steps)} steps", execution=ex)
    say(db, ex, line, "plan")


def _build_plan(db, ex: Execution) -> None:
    wf = WORKFLOWS[ex.workflow]
    skipped = {s.key for s in ex.steps if s.status == "skipped"}
    ex.steps.clear()
    db.flush()
    ctx = CallContext(ex.user_id, ex.id)
    db.commit()
    said = sarvam.translate_lines(ctx, [s.description for s in wf.steps], ex.language, "Explain the plan")
    for i, s in enumerate(wf.steps, 1):
        ex.steps.append(ExecutionStep(
            step_order=i, key=s.key, tool_name=s.tool, depends_on=list(s.depends_on), optional=s.optional,
            description=said[s.description],
            expected_output=s.expected, status="skipped" if s.key in skipped else "pending"))


def preview(ex: Execution, user: User) -> dict | None:
    """Totals shown on the approval screen, computed by the same code that will run."""
    if ex.workflow in ("quotation", "invoice") and not missing_fields(WORKFLOWS[ex.workflow], ex.ledger):
        t = totals_of(ex, user)
        return {"lines": [{**x, "unit_price": rupees(x["unit_price"]), "amount": rupees(x["amount"])} for x in t["lines"]],
                "subtotal": rupees(t["subtotal"]), "gst": rupees(t["gst"]), "gst_rate": t["gst_rate"],
                "taxes": [{"name": n, "rate": r, "amount": rupees(a)} for n, r, a in tax_lines(t)],
                "tax_delivery": t["tax_delivery"],
                "delivery": rupees(t["delivery"]), "total": rupees(t["total"])}
    return None


@contextmanager
def _alone(db, ex: Execution):
    """Hold the task's lease while a request changes it."""
    db.commit()
    with lease.holding(ex.id, wait=5) as mine:
        if not mine:
            raise EngineError("This task is still being worked on. Try again in a moment.")
        db.refresh(ex)
        try:
            yield
        except BaseException:
            db.rollback()  # give the database back before the lease, or the two would wait for each other
            raise


def answer(db, ex: Execution, user: User, answers: dict[str, Any]) -> dict[str, str]:
    """Apply answers from the question cards. Returns problems by field; saves nothing if there are any."""
    with _alone(db, ex):  # so that an approval cannot start in the middle of a change
        return _answer(db, ex, user, answers)


def _answer(db, ex: Execution, user: User, answers: dict[str, Any]) -> dict[str, str]:
    if ex.status not in ("needs_clarification", "awaiting_approval"):
        raise EngineError("These details can no longer be changed.")
    wf, ledger, errors = WORKFLOWS[ex.workflow], dict(ex.ledger), {}
    for key, raw in answers.items():
        f = wf.field(key)
        if f is None:
            continue
        if raw in (None, "", []):
            if f.required and f.assumption is None:
                errors[key] = "This is needed."
            else:
                ledger.pop(key, None)  # an optional detail can be taken back; an assumption returns to its default
            continue
        try:
            value = coerce(f, raw, user.timezone)
        except BadValue as exc:
            errors[key] = str(exc)
            continue
        if not is_complete(f, value):
            errors[key] = "Every item needs a quantity and a price."
            continue
        same = key in ledger and ledger[key]["value"] == value
        if not same:
            ledger[key] = {"value": value, "source": "answered", "evidence": ""}
    if not errors:  # a clash with a detail that is not on this form becomes a question of its own
        errors = {k: v for k, v in conflicts(ex.workflow, values(ledger), user.timezone).items() if k in answers}
    if errors:
        return errors
    ex.ledger = ledger
    record(db, ex.user_id, "answered", f"You gave {len(answers)} details", execution=ex)
    advance(db, ex)
    db.commit()
    return {}


# ---- 3. approve, execute, verify --------------------------------------------------------------------


def approve(db, ex: Execution, skip: list[str], version: str | None = None, accept: list[str] = ()) -> None:
    """`version` is the plan the person was looking at. If the plan has changed since, nothing starts.
    `accept` names the serious compliance points they chose to go ahead with."""
    with _alone(db, ex):
        _approve(db, ex, skip, version, accept)
    submit(run_job, ex.id)


def _approve(db, ex: Execution, skip: list[str], version: str | None, accept: list[str]) -> None:
    if ex.status == "awaiting_approval" and version and version != plan_version(ex):
        raise EngineError("The plan changed after you opened it. Check it again, then approve.")
    user, found = db.get(User, ex.user_id), []
    if ex.status == "awaiting_approval":
        if clash := conflicts(ex.workflow, values(ex.ledger), user.timezone):
            raise EngineError(f"{next(iter(clash.values()))} Change the details, then approve.")
        found = review(db, ex, user)
        if left := [x for x in found if x["level"] == "must" and x["key"] not in accept]:
            raise EngineError(f"{left[0]['title']}. Fix it, or confirm that you want to go ahead.")
        found = [x | {"accepted": True} if x["level"] == "must" else x for x in found]
    allowed = {s.key for s in WORKFLOWS[ex.workflow].steps if s.optional}
    # A compare-and-set, so a double click cannot start the work twice.
    won = db.execute(update(Execution).where(Execution.id == ex.id, Execution.status == "awaiting_approval")
                     .values(status="executing", started_at=now(), error_message=None)).rowcount
    if not won:
        raise EngineError("This plan is not waiting for approval.")
    db.refresh(ex)
    for s in ex.steps:
        s.status = "skipped" if s.key in skip and s.key in allowed else "pending"
    ex.understanding = ex.understanding | {"seller": seller_of(ex, user), "compliance": found}
    db.add(Approval(execution_id=ex.id, plan_snapshot={
        "accepted": [x["key"] for x in found if x.get("accepted")],
        "version": plan_version(ex), "steps": [{"key": s.key, "tool": s.tool_name, "status": s.status} for s in ex.steps], "facts": ex.ledger}))
    record(db, ex.user_id, "approved", "You approved the plan", execution=ex)
    db.commit()


def retry(db, ex: Execution) -> None:
    target = "executing" if ex.steps else "understanding"
    won = db.execute(update(Execution).where(Execution.id == ex.id, Execution.status == "failed")
                     .values(status=target, error_message=None, recoveries=0)).rowcount
    if not won:
        raise EngineError("Only a failed task can be retried.")
    record(db, ex.user_id, "retried", "Retrying from the step that failed", execution=ex)
    db.commit()
    if target == "executing":
        submit(run_job, ex.id)
    else:
        submit(*_reading(ex.id, ex.instruction))


def cancel(db, ex: Execution) -> None:
    won = db.execute(update(Execution).where(Execution.id == ex.id, Execution.status.in_((*ACTIVE, "failed")))
                     .values(status="cancelled", completed_at=now())).rowcount
    if not won:
        raise EngineError("This task has already finished.")
    record(db, ex.user_id, "cancelled", "You cancelled the task", execution=ex)
    db.commit()


def run_job(execution_id: uuid.UUID) -> None:
    with SessionLocal() as db:
        ex = db.get(Execution, execution_id)
        user = db.get(User, ex.user_id)
        for step in ex.steps:
            db.refresh(ex, ["status"])
            if ex.status == "cancelled":
                return
            if step.status in ("done", "skipped"):
                continue  # finished work is never repeated
            outputs = {s.key: s.output_data for s in ex.steps if s.status == "done"}
            tool = TOOLS[step.tool_name]
            step.status, step.started_at, step.error = "running", now(), None
            step.attempts += 1
            lease.confirm(db, ex.id)
            record(db, user.id, "tool_started", step.description, execution=ex, tool=tool.name)
            db.commit()
            run = Run(db, user, ex, step.key, outputs)
            try:
                if tool.name.startswith(("generate_", "create_tasks")):
                    _warm_labels(run, tool.name)
                output = tool.run(run)
                checks = tool.verify(run, output)
                if not all(c["passed"] for c in checks):
                    raise ToolError("Check failed: " + ", ".join(c["name"] for c in checks if not c["passed"]))
            except (ToolError, SarvamError) as exc:
                message = exc.message if isinstance(exc, SarvamError) else str(exc)
                db.rollback()
                step.status, step.error = "failed", message
                record(db, user.id, "tool_failed", f"{step.description}: {message}", execution=ex, status="error",
                       tool=tool.name)
                db.commit()
                fail(db, ex, message)
                return
            step.status, step.output_data, step.checks, step.completed_at = "done", output, checks, now()
            record(db, user.id, "tool_done", step.description, execution=ex, tool=tool.name, checks=len(checks))
            lease.confirm(db, ex.id)
            db.commit()  # the tool's writes and the step's status land together
        _finish(db, ex, user)


def _warm_labels(run: Run, tool: str) -> None:
    """Translate labels before the tool opens a write transaction."""
    if tool == "create_tasks":
        run.label("Weekly goal") if run.outputs.get("schedule", {}).get("kind") == "study" else None
    else:
        compose(run)
        if tool == "generate_xlsx":
            for n in ("Quantity", "Done", "Hours", "GST", "Delivery"):
                run.label(n)
    run.db.commit()


def _finish(db, ex: Execution, user: User) -> None:
    ex.status = "verifying"
    record(db, user.id, "verifying", "Checking the results", execution=ex)
    db.commit()
    outputs = {s.key: s.output_data for s in ex.steps if s.status == "done"}
    document = compose(Run(db, user, ex, "", outputs)) if outputs.keys() & {"totals", "schedule", "draft"} else None
    checks = [{**c, "step": s.key} for s in ex.steps if s.status == "done" for c in s.checks]
    judgement = _judge(ex, document) if document else {}
    result = {"document": document, "files": [o["file_id"] for o in outputs.values() if "file_id" in o],
              "tasks": outputs.get("tasks", {}).get("count", 0),
              "reminders": outputs.get("reminders", {}).get("count", 0),
              "total": rupees(outputs["totals"]["total"]) if "totals" in outputs else None}
    parts = ["Done."]
    if result["total"]:
        parts.append(f"The total is {result['total']}.")
    if result["tasks"]:
        parts.append(f"I added {result['tasks']} tasks to your list.")
    if result["reminders"]:
        parts.append(f"I set {result['reminders']} reminders.")
    if result["files"]:
        parts.append("Your files are ready to download.")
    line = phrase(db, ex, " ".join(parts))
    db.refresh(ex, ["status"])
    if ex.status == "cancelled":
        return
    lease.confirm(db, ex.id)
    ex.verification = {
        "checks": checks, "passed": sum(c["passed"] for c in checks), "total": len(checks), "judgement": judgement,
        "assumptions": [k for k, v in ex.ledger.items() if v["source"] == "assumed"],
        "skipped": [s.description for s in ex.steps if s.status == "skipped"],
    }
    ex.result, ex.status, ex.completed_at = result, "completed", now()
    record(db, user.id, "completed", f"{len(checks)} checks passed", execution=ex)
    say(db, ex, line, "result")
    db.commit()


def _judge(ex: Execution, document: dict) -> dict:
    """Sarvam Prism gives a calibrated opinion. It informs the user; it does not override the hard checks."""
    try:
        a = sarvam.decide(
            CallContext(ex.user_id, ex.id), "Judge the finished work",
            {"request": ex.instruction[:3000], "facts": values(ex.ledger), "deliverable": str(document)[:9000]},
            {"fulfils": {"type": "noul", "instructions": "Does the deliverable do what the request asked for?"},
             "invented": {"type": "noul", "instructions":
                          "Does the deliverable state a specific fact, price, date or promise that conflicts with or "
                          "goes beyond the supplied facts? Dates and totals worked out from the facts are fine."}},
        )
        return {"fulfils": round(float(a["fulfils"]["noul"]), 3), "invented": round(float(a["invented"]["noul"]), 3)}
    except (SarvamError, KeyError, TypeError, ValueError) as exc:
        return {"unavailable": exc.message if isinstance(exc, SarvamError) else "Prism gave no usable answer."}


def begin_template(execution_id: uuid.UUID) -> None:
    """A template has no words to read, so it goes straight to its questions."""
    with SessionLocal() as db:
        ex = db.get(Execution, execution_id)
        advance(db, ex)
        db.commit()


def _reading(execution_id: uuid.UUID, instruction: str) -> tuple:
    return (understand_job, execution_id, instruction) if instruction else (begin_template, execution_id)


def recover() -> int:
    """Continue work whose server stopped. Runs at start-up and with every scheduler tick.

    A task that another server is working on has a live lease and is left alone. Steps already marked done
    are skipped. A task that stops its server again and again is set aside for the person to decide.
    """
    with SessionLocal() as db:
        # The original file is never kept, so reading it cannot be continued after a restart.
        db.execute(update(Upload).where(Upload.status == "processing", Upload.created_at < now() - timedelta(minutes=10))
                   .values(status="failed", error="Reading this file was interrupted. Attach it again."))
        db.commit()
        stuck = db.execute(select(Execution.id, Execution.status, Execution.instruction, Execution.recoveries).where(
            Execution.status.in_(BUSY), or_(Execution.lease_until.is_(None), Execution.lease_until < now()))
            .order_by(Execution.created_at).limit(50)).all()
        resume = []
        for eid, status, instruction, before in stuck:
            if eid in _waiting:
                continue  # already in this server's queue
            if before >= MAX_RECOVERIES:
                metrics.add("saksham_jobs_set_aside_total")
                fail(db, db.get(Execution, eid), "This task stopped several times. Nothing finished was lost. "
                                                 "Try again, or change the details.")
                continue
            # Compare-and-set, so two servers starting together count one recovery between them.
            if db.execute(update(Execution).where(Execution.id == eid, Execution.recoveries == before)
                          .values(recoveries=before + 1)).rowcount:
                resume.append((eid, status, instruction))
            db.commit()
    for eid, status, instruction in resume:
        metrics.add("saksham_jobs_recovered_total")
        log.info("continuing execution=%s status=%s", eid, status)
        submit(*(_reading(eid, instruction) if status == "understanding" else (run_job, eid)))
    return len(resume)
