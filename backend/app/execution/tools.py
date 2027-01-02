"""The allowlisted tools. The model never chooses code to run; it can only fill in facts that these use.

Each tool has a permission, a run function and a verifier that looks at the real outcome, not
at the tool's own success message. A tool's database writes commit in one transaction with its
step, so a retry can never repeat finished work.
"""

import hashlib
import io
import re
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from docx import Document
from openpyxl import load_workbook
from pypdf import PdfReader
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..compliance import STATES, place_of, seller_of, tax_split
from ..integrations.sarvam import CallContext, sarvam
from ..models import Execution, GeneratedFile, Reminder, Task, User, now
from . import calc, documents, drafting
from .workflows import WORKFLOWS, values


class ToolError(Exception):
    pass


@dataclass
class Run:
    db: Session
    user: User
    execution: Execution
    step_key: str
    outputs: dict[str, dict]
    facts: dict = field(init=False)
    labels: dict[str, str] = field(default_factory=dict)

    def __post_init__(self):
        self.facts = values(self.execution.ledger)

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.user.timezone)

    @property
    def call(self) -> CallContext:
        return CallContext(self.user.id, self.execution.id)

    @property
    def sender(self) -> str:
        """Who a document is from. "Guest" is our word for a person without an account, not their name."""
        return self.user.organisation or ("" if self.user.name == "Guest" else self.user.name)

    def label(self, text: str) -> str:
        """Fixed wording, all translated by Sarvam in one request and cached. Falls back to English."""
        if not self.labels:
            self.labels |= sarvam.translate_lines(
                self.call, list(LABELS), self.execution.language, "Translate document labels")
        return self.labels.get(text, text)

    def day(self, iso: str) -> str:
        d = date.fromisoformat(iso[:10])
        return f"{d.day:02d}/{d.month:02d}/{d.year}"


# "Quotation" is not here on purpose. Translators read it as words quoted from a book, and Indian
# businesses write the English word anyway.
LABELS = (
    "Invoice", "Customer", "Date", "Invoice number", "Payment due", "Valid until", "Item", "Quantity", "Unit price",
    "Amount", "Total before GST", "GST", "Delivery", "Grand total", "GST is calculated on the items, not on delivery.",
    "GST is calculated on the items and on delivery.", "Tax invoice", "Bill of supply", "Taxable value", "Our address", "Our GSTIN",
    "Customer address", "Customer GSTIN", "Place of supply", "Tax payable on reverse charge", "No", "Authorised signatory",
    "Start date", "Finish by", "Start", "Activity", "Finish", "Done", "Target date", "Daily study hours",
    "Total hours", "Time for each subject", "Subjects", "Hours", "Revision", "Schedule", "Action items", "Weekly goal",
)


@dataclass(frozen=True)
class Tool:
    name: str
    permission: str
    run: Callable[[Run], dict]
    verify: Callable[[Run, dict], list[dict]]


def check(name: str, passed: bool, detail: str = "") -> dict:
    return {"name": name, "passed": bool(passed), "detail": detail}


# ---- calculation and scheduling ---------------------------------------------------------


def totals_of(ex: Execution, user: User) -> dict:
    """The approval screen and the finished file both use this."""
    f = values(ex.ledger)
    return calc.price(f["items"], f["gst_rate"], f.get("delivery_charge", "0"), f.get("delivery_gst") == "yes",
                      tax_split(ex.workflow, f, seller_of(ex, user)))


def _totals(r: Run) -> dict:
    return totals_of(r.execution, r.user)


def _verify_totals(r: Run, out: dict) -> list[dict]:
    lines = sum(Decimal(i["quantity"]) * Decimal(i["unit_price"]) for i in r.facts["items"])
    tax, fee = 1 + Decimal(r.facts["gst_rate"]) / 100, Decimal(r.facts.get("delivery_charge", "0"))
    expected = lines * tax + fee * (tax if r.facts.get("delivery_gst") == "yes" else 1)
    # Rounding each line to the paisa can move the sum by at most half a paisa per line, plus GST.
    slack = Decimal("0.01") * (len(r.facts["items"]) + 2)
    return [check("Grand total recalculated a second way", abs(expected - Decimal(out["total"])) <= slack,
                  calc.rupees(out["total"]))]


def _schedule(r: Run) -> dict:
    f = r.facts
    try:
        if "subjects" in f:
            start = datetime.now(r.tz).date() + timedelta(days=1)
            return calc.study_schedule(f["subjects"], start, date.fromisoformat(f["target_date"]),
                                       f["hours_per_day"], f.get("days_off", "none"))
        return calc.activity_schedule(f["activities"], date.fromisoformat(f["start_date"]),
                                      date.fromisoformat(f["target_date"]))
    except ValueError as exc:
        raise ToolError(str(exc)) from None


def _verify_schedule(r: Run, out: dict) -> list[dict]:
    if out["kind"] == "activities":
        rows = out["activities"]
        return [check("Every activity has dates", [a["activity"] for a in rows] == r.facts["activities"],
                      f"{len(rows)} activities"),
                check("Finishes by your date", max(a["end"] for a in rows) <= r.facts["target_date"])]
    daily = [sum(Decimal(s["hours"]) for s in d["sessions"]) for d in out["days"]]
    covered = {s["subject"] for d in out["days"] for s in d["sessions"]}
    return [
        check("No day goes over your hours", max(daily) <= Decimal(r.facts["hours_per_day"]),
              f"{r.facts['hours_per_day']} h a day"),
        check("Every subject is included", covered == set(r.facts["subjects"]),
              f"{len(covered)} of {len(r.facts['subjects'])}"),
        check("Finishes by your target date", out["days"][-1]["date"] <= r.facts["target_date"]),
    ]


# ---- writing ------------------------------------------------------------------------------


def _draft(r: Run) -> dict:
    prefs = r.user.preferences
    return drafting.write(r.call, WORKFLOWS[r.execution.workflow], r.facts, r.execution.instruction,
                          r.execution.language, r.sender,
                          prefs.output_style if prefs else "concise", r.user.timezone)


def _verify_draft(r: Run, out: dict) -> list[dict]:
    text = " ".join([out["title"]] + [t for s in out["sections"] for t in s["paragraphs"] + s["bullets"]])
    result = [check("The draft has content", len(text) > 40)]
    if r.execution.workflow == "lesson_plan":
        result.append(check("Subject content needs your review", True, f"Written by {out['writer']}"))
    else:
        left = drafting.unsupported_numbers(text, drafting.allowed_numbers(r.facts, r.execution.instruction))
        red = out["review"]["figures_redacted"]
        result.append(check("Every figure came from you", not left,
                            f"{len(red)} marked 'to confirm'" if red else "No invented figures"))
    return result


# ---- tasks and reminders ---------------------------------------------------------------------


def _at(r: Run, iso: str, hhmm: str) -> datetime:
    return datetime.combine(date.fromisoformat(iso[:10]), time.fromisoformat(hhmm), r.tz)


def _tasks(r: Run) -> dict:
    ex, rows = r.execution, []
    category = WORKFLOWS[ex.workflow].category
    if schedule := r.outputs.get("schedule"):
        if schedule["kind"] == "activities":
            rows = [(a["activity"], "", _at(r, a["end"], "18:00"), "medium", True) for a in schedule["activities"]]
        else:
            for d in schedule["days"][:7]:
                name = ", ".join(s["subject"] for s in d["sessions"])
                detail = " · ".join(f"{s['subject']}: {s['hours']} h" for s in d["sessions"])
                rows.append((name, detail, _at(r, d["date"], "22:00"), "medium", False))
            weeks: dict[tuple, list] = {}
            for d in schedule["days"]:
                weeks.setdefault(date.fromisoformat(d["date"]).isocalendar()[:2], []).append(d)
            word = r.label("Weekly goal")
            for n, days in enumerate(list(weeks.values())[:26], 1):
                subjects = list(dict.fromkeys(s["subject"] for d in days for s in d["sessions"]))
                rows.append((f"{word} {n}: {', '.join(subjects)}", "", _at(r, days[-1]["date"], "22:00"), "high", True))
    elif draft := r.outputs.get("draft"):
        rows = [(a["title"], a["owner"], _at(r, a["due_date"], "18:00") if a["due_date"] else None, "medium", False)
                for a in draft["actions"]]
    else:
        rows = [(r.facts["reminder_text"], "", datetime.fromisoformat(r.facts["remind_at"]), "medium", False)]
    previous, ids = None, []
    for i, (title, detail, due, priority, chained) in enumerate(rows):
        task = Task(user_id=r.user.id, conversation_id=ex.conversation_id, execution_id=ex.id, title=title[:300],
                    description=detail, category=category, priority=priority, due_at=due, position=i,
                    depends_on_id=previous if chained else None)
        r.db.add(task)
        r.db.flush()
        ids.append(str(task.id))
        previous = task.id if chained else previous
    return {"count": len(ids), "task_ids": ids}


def _verify_tasks(r: Run, out: dict) -> list[dict]:
    n = r.db.scalar(select(func.count()).select_from(Task).where(Task.execution_id == r.execution.id,
                                                                Task.user_id == r.user.id))
    return [check("Tasks are saved in your account", n == out["count"], f"{n} found in the database")]


def _reminders(r: Run) -> dict:
    if r.execution.workflow == "reminder":
        rows = [(r.facts["reminder_text"], datetime.fromisoformat(r.facts["remind_at"]))]
    else:
        rows = [(", ".join(s["subject"] for s in d["sessions"]), _at(r, d["date"], r.facts.get("reminder_time", "18:00")))
                for d in r.outputs["schedule"]["days"][:7]]
    rows = [(t, w) for t, w in rows if w > now()]
    if not rows:
        raise ToolError("That reminder time has already passed.")
    r.db.add_all(Reminder(user_id=r.user.id, execution_id=r.execution.id, title=t[:300], due_at=w) for t, w in rows)
    r.db.flush()
    return {"count": len(rows), "first": min(w for _, w in rows).isoformat()}


def _verify_reminders(r: Run, out: dict) -> list[dict]:
    n = r.db.scalar(select(func.count()).select_from(Reminder).where(Reminder.execution_id == r.execution.id))
    return [check("Reminders are scheduled", n == out["count"], f"{n} found in the database")]


# ---- documents ----------------------------------------------------------------------------------


def compose(r: Run) -> dict:
    """Build the document from stored facts and computed results. Used for files and the on-screen preview."""
    f, L, wf = r.facts, r.label, r.execution.workflow
    today = datetime.now(r.tz).date()
    seller = seller_of(r.execution, r.user)
    sender = seller["name"] if wf == "invoice" else r.sender
    doc: dict = {"title": "", "subtitle": sender, "meta": [], "sections": [], "totals": [], "footer": ""}
    if totals := r.outputs.get("totals"):
        taxed = Decimal(totals["gst_rate"]) > 0
        formal = wf == "invoice" and bool(seller["gstin"])
        doc["title"] = L(("Tax invoice" if taxed else "Bill of supply") if formal else
                         "Invoice" if wf == "invoice" else "Quotation")
        doc["meta"] = [[L("Customer"), f["customer_name"]], [L("Date"), r.day(today.isoformat())]]
        if wf == "invoice":
            place = place_of(f)
            doc["meta"] = [[L(k), v] for k, v in (
                ("Our address", seller["address"]), ("Our GSTIN", seller["gstin"])) if v] + doc["meta"] + [
                [L(k), v] for k, v in (
                    ("Customer address", f.get("customer_address")), ("Customer GSTIN", f.get("customer_gstin")),
                    ("Place of supply", f"{STATES[place]} ({place})" if place else "")) if v]
        if wf == "invoice":
            doc["meta"] += [[L("Invoice number"), f["invoice_number"]],
                            [L("Payment due"), r.day((today + timedelta(days=int(Decimal(f["due_days"])))).isoformat())]]
        else:
            end = today + timedelta(days=int(Decimal(f["validity_days"])))
            doc["meta"].append([L("Valid until"), r.day(end.isoformat())])
        if formal and taxed:
            doc["meta"].append([L("Tax payable on reverse charge"), L("No")])
        coded = any(x.get("hsn") for x in totals["lines"])
        doc["sections"] = [{"heading": "", "paragraphs": [], "bullets": [], "table": {
            "columns": [L("Item"), *(["HSN/SAC"] if coded else []), L("Quantity"), L("Unit price"), L("Amount")],
            "numeric": [2, 3, 4] if coded else [1, 2, 3],
            "widths": [3.4, 1.5, 1.5, 2.2, 2.6] if coded else [4, 1.6, 2.4, 2.6],
            "rows": [[x["name"], *([x.get("hsn", "")] if coded else []), x["quantity"], calc.rupees(x["unit_price"]),
                      calc.rupees(x["amount"])] for x in totals["lines"]]}}]
        fee, on_delivery = Decimal(totals["delivery"]), totals.get("tax_delivery", False)
        delivery = [[L("Delivery"), calc.rupees(totals["delivery"])]]
        taxes = [[f"{L('GST') if name == 'GST' else name} ({rate}%)", calc.rupees(amount)]
                 for name, rate, amount in calc.tax_lines(totals)]
        doc["totals"] = [[L("Total before GST"), calc.rupees(totals["subtotal"])],
                         *([*delivery, [L("Taxable value"), calc.rupees(totals["taxable"])], *taxes]
                           if on_delivery and fee and taxed else [*taxes, *delivery]),
                         [L("Grand total"), calc.rupees(totals["total"])]]
        if fee and taxed:
            doc["footer"] = L("GST is calculated on the items and on delivery." if on_delivery else
                              "GST is calculated on the items, not on delivery.")
        if wf == "invoice":
            doc["footer"] = "\n".join(x for x in (doc["footer"], f"{L('Authorised signatory')}: ____________________") if x)
    elif schedule := r.outputs.get("schedule"):
        doc["title"] = f["goal"]
        if schedule["kind"] == "activities":
            doc["meta"] = [[L("Start date"), r.day(f["start_date"])], [L("Finish by"), r.day(f["target_date"])]]
            table = {"columns": [L("Start"), L("Activity"), L("Finish"), L("Done")], "widths": [2, 5, 2, 1.2],
                     "rows": [[r.day(a["start"]), a["activity"], r.day(a["end"]), ""] for a in schedule["activities"]]}
        else:
            doc["meta"] = [[L("Target date"), r.day(f["target_date"])], [L("Daily study hours"), f["hours_per_day"]],
                           [L("Total hours"), schedule["total_hours"]]]
            doc["sections"].append({"heading": L("Time for each subject"), "paragraphs": [], "bullets": [
                f"{s}: {h} h" for s, h in schedule["by_subject"].items()]})
            table = {"columns": [L("Date"), L("Subjects"), L("Hours")], "widths": [2, 6, 1.4], "numeric": [2],
                     "rows": [[r.day(d["date"]),
                               " + ".join(f"{s['subject']} ({s['hours']} h)" for s in d["sessions"])
                               + (f" · {L('Revision')}" if d["sessions"][0]["revision"] else ""),
                               calc_hours(d)] for d in schedule["days"]]}
        doc["sections"].append({"heading": L("Schedule"), "paragraphs": [], "bullets": [], "table": table})
    else:
        draft = r.outputs["draft"]
        doc["title"], doc["sections"] = draft["title"], [dict(s) for s in draft["sections"]]
        if draft["actions"]:
            doc["sections"].append({"heading": L("Action items"), "paragraphs": [], "bullets": [
                " · ".join(x for x in (a["title"], a["owner"], r.day(a["due_date"]) if a["due_date"] else "") if x)
                for a in draft["actions"]]})
    return doc


def calc_hours(day: dict) -> str:
    return format(sum(Decimal(s["hours"]) for s in day["sessions"]).normalize(), "f")


def _store(r: Run, kind: str, content: bytes) -> dict:
    base = re.sub(r"[^\w\- ]+", "", r.execution.title, flags=re.UNICODE).strip().replace(" ", "-")[:60]
    file = GeneratedFile(user_id=r.user.id, execution_id=r.execution.id, step_key=r.step_key,
                         filename=f"{base or r.execution.workflow}.{kind}", file_type=kind, size=len(content),
                         sha256=hashlib.sha256(content).hexdigest(), content=content)
    r.db.add(file)
    r.db.flush()
    return {"file_id": str(file.id), "filename": file.filename, "size": file.size, "sha256": file.sha256}


def _pdf(r: Run) -> dict:
    return _store(r, "pdf", documents.render_pdf(compose(r)))


def _docx(r: Run) -> dict:
    return _store(r, "docx", documents.render_docx(compose(r)))


def _xlsx(r: Run) -> dict:
    L = r.label
    if totals := r.outputs.get("totals"):
        names = ("Item", "Quantity", "Unit price", "Amount", "Total before GST", "GST", "Delivery", "Grand total")
        return _store(r, "xlsx", documents.render_priced_xlsx(r.execution.title, {n: L(n) for n in names}, totals))
    s = r.outputs["schedule"]
    if s["kind"] == "activities":
        return _store(r, "xlsx", documents.render_table_xlsx(
            r.execution.title, [L("Start"), L("Activity"), L("Finish"), L("Done")],
            [[date.fromisoformat(a["start"]), a["activity"], date.fromisoformat(a["end"]), ""] for a in s["activities"]]))
    return _store(r, "xlsx", documents.render_table_xlsx(
        r.execution.title, [L("Date"), L("Subjects"), L("Hours"), L("Done")],
        [[date.fromisoformat(d["date"]), " + ".join(f"{x['subject']} ({x['hours']} h)" for x in d["sessions"]),
          float(calc_hours(d)), ""] for d in s["days"]]))


def _verify_file(r: Run, out: dict) -> list[dict]:
    """Read the stored bytes back and open them as the format they claim to be."""
    r.db.flush()
    file = r.db.scalar(select(GeneratedFile).where(GeneratedFile.id == uuid.UUID(out["file_id"]))
                       .execution_options(populate_existing=True))
    if file is None:
        return [check("The file exists", False)]
    content = file.content
    results = [check("The stored file is intact", hashlib.sha256(content).hexdigest() == out["sha256"],
                     f"{len(content) / 1024:.0f} KB")]
    try:
        if file.file_type == "pdf":
            reader = PdfReader(io.BytesIO(content))
            text = re.sub(r"\s+", "", "".join(p.extract_text() for p in reader.pages))
            results.append(check("The PDF opens", len(reader.pages) > 0, f"{len(reader.pages)} pages"))
        elif file.file_type == "docx":
            d = Document(io.BytesIO(content))
            text = re.sub(r"\s+", "", "".join(p.text for p in d.paragraphs))
            results.append(check("The Word document opens", bool(text)))
        else:
            ws = load_workbook(io.BytesIO(content)).active
            text = ""
            results.append(check("The spreadsheet opens", ws.max_row > 3, f"{ws.max_row} rows"))
        if (totals := r.outputs.get("totals")) and file.file_type == "pdf":
            wanted = [calc.rupees(totals["total"])] + [calc.rupees(x["unit_price"]) for x in totals["lines"]]
            results.append(check("Your prices and the total appear in the PDF",
                                 all(w.lstrip("₹") in text for w in wanted), wanted[0]))
    except Exception as exc:  # any parser failure means the file is not usable
        results.append(check("The file opens", False, type(exc).__name__))
    file.verification_status = "verified" if all(c["passed"] for c in results) else "failed"
    return results


TOOLS: dict[str, Tool] = {
    t.name: t
    for t in (
        Tool("calculate_totals", "Calculate with your figures", _totals, _verify_totals),
        Tool("build_schedule", "Plan with your dates", _schedule, _verify_schedule),
        Tool("draft_content", "Send your details to Sarvam to write a draft", _draft, _verify_draft),
        Tool("create_tasks", "Add tasks to your account", _tasks, _verify_tasks),
        Tool("create_reminders", "Add reminders to your account", _reminders, _verify_reminders),
        Tool("generate_pdf", "Save a file to your account", _pdf, _verify_file),
        Tool("generate_docx", "Save a file to your account", _docx, _verify_file),
        Tool("generate_xlsx", "Save a file to your account", _xlsx, _verify_file),
    )
}
