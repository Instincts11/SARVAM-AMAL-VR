"""What SAKSHAM can do, declared as data. Every profession shares the same engine."""

import re
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from typing import Any
from zoneinfo import ZoneInfo

from ..ai.grounding import ascii_digits
from ..compliance import STATES, gstin, tidy_all


@dataclass(frozen=True)
class Field:
    key: str
    label: str
    kind: str  # text | longtext | number | money | date | datetime | choice | list | items
    question: str = ""
    required: bool = True
    options: tuple[tuple[str, str], ...] = ()
    # Shown to the user as an assumption they can change; never applied silently.
    assumption: str | None = None
    minimum: float | None = None
    maximum: float | None = None
    hint: str = ""


@dataclass(frozen=True)
class Step:
    key: str
    tool: str
    description: str
    expected: str
    depends_on: tuple[str, ...] = ()
    optional: bool = False


@dataclass(frozen=True)
class Workflow:
    key: str
    name: str
    category: str
    purpose: str
    fields: tuple[Field, ...]
    steps: tuple[Step, ...]
    risk: str = "low"
    drafting: str = ""  # instructions for draft_content, when used

    def field(self, key: str) -> Field | None:
        return next((f for f in self.fields if f.key == key), None)


GST = (("0", "No GST"), ("5", "5%"), ("18", "18%"), ("40", "40%"))

_priced = (
    Field("customer_name", "Customer name", "text", "Who is this for?"),
    Field("items", "Items and prices", "items", "What is the price per unit for each item?"),
    Field("gst_rate", "GST", "choice", "Which GST rate applies?", options=GST, minimum=0, maximum=100),
    Field("delivery_charge", "Delivery charge", "money", "Is there a delivery charge?", assumption="0",
          minimum=0, hint="Enter 0 if delivery is free"),
    Field("delivery_gst", "GST on delivery", "choice", "Is GST charged on delivery too?",
          options=(("yes", "Yes, at the same rate"), ("no", "No")), assumption="yes",
          hint="Delivery charged together with the goods is normally taxed with them"),
)
_price_steps = (
    Step("totals", "calculate_totals", "Calculate line totals, GST and grand total", "Exact totals in rupees"),
    Step("pdf", "generate_pdf", "Create the PDF", "A readable PDF file", ("totals",)),
    Step("xlsx", "generate_xlsx", "Create a spreadsheet with live formulas", "An .xlsx file", ("totals",), True),
)

WORKFLOWS: dict[str, Workflow] = {
    w.key: w
    for w in (
        Workflow(
            "study_plan", "Study plan", "study",
            "Build a day-by-day study timetable, with tasks and reminders",
            (
                Field("goal", "Goal", "text", "What are you preparing for?"),
                Field("subjects", "Subjects, most important first", "list",
                      "Which subjects are your priorities?", hint="Separate with commas, most important first"),
                Field("target_date", "Target date", "date", "What is your target completion date?"),
                Field("hours_per_day", "Hours per day", "number", "How many hours can you study each day?",
                      minimum=0.5, maximum=14),
                Field("days_off", "Days off", "choice", "Which days should stay free?",
                      options=(("none", "No days off"), ("sunday", "Sundays"), ("weekend", "Weekends")),
                      assumption="sunday"),
                Field("reminder_time", "Reminder time", "choice", "When should I remind you?",
                      options=(("07:00", "7 am"), ("09:00", "9 am"), ("18:00", "6 pm"), ("20:00", "8 pm")),
                      assumption="18:00"),
            ),
            (
                Step("schedule", "build_schedule", "Fit your subjects into the days you have", "A dated timetable"),
                Step("tasks", "create_tasks", "Add study sessions and weekly goals to My Tasks",
                     "Tasks saved to your account", ("schedule",)),
                Step("reminders", "create_reminders", "Set reminders for the first week",
                     "Reminders inside SAKSHAM", ("schedule",), True),
                Step("pdf", "generate_pdf", "Create a printable study plan", "A readable PDF file", ("schedule",)),
                Step("xlsx", "generate_xlsx", "Create the timetable as a spreadsheet", "An .xlsx file",
                     ("schedule",), True),
            ),
        ),
        Workflow(
            "quotation", "Quotation", "business", "Prepare a customer quotation with exact totals",
            (*_priced,
             Field("validity_days", "Valid for (days)", "number", "How many days is this price valid?",
                   assumption="15", minimum=1, maximum=365)),
            _price_steps, risk="medium",
        ),
        Workflow(
            "invoice", "Invoice", "business", "Prepare an invoice with exact totals",
            (Field("invoice_number", "Invoice number", "text", "What is the invoice number?"),
             *_priced,
             Field("customer_gstin", "Customer GSTIN", "text", "What is the customer's GSTIN, if they have one?",
                   required=False),
             Field("customer_address", "Customer address", "text", "What is the customer's address?", required=False),
             Field("place_of_supply", "Place of supply", "choice", "Which state is this supplied to?", required=False,
                   options=tuple(STATES.items()), hint="Decides between CGST with SGST, and IGST"),
             Field("due_days", "Payment due in (days)", "number", "In how many days is payment due?",
                   assumption="15", minimum=0, maximum=365)),
            _price_steps, risk="medium",
        ),
        Workflow(
            "proposal", "Client proposal", "business", "Write a project proposal for a client",
            (
                Field("client_name", "Client name", "text", "Who is the client?"),
                Field("project", "Project", "longtext", "What will you build or do for them?"),
                Field("deliverables", "Deliverables", "list", "What will you hand over?",
                      hint="Separate with commas"),
                Field("price", "Total price (₹)", "money", "What is the total price?", minimum=0),
                Field("timeline", "Timeline", "text", "How long will it take?", hint="For example, 6 weeks"),
                Field("terms", "Payment terms", "text", "Any payment terms?", required=False),
            ),
            (Step("draft", "draft_content", "Write the proposal from your details only", "Proposal text"),
             Step("pdf", "generate_pdf", "Create the PDF", "A readable PDF file", ("draft",)),
             Step("docx", "generate_docx", "Create an editable Word document", "A .docx file", ("draft",), True)),
            risk="medium",
            drafting="A persuasive, plain project proposal: understanding of the need, approach, deliverables, "
                     "timeline, price, next step. Do not promise anything that was not supplied.",
        ),
        Workflow(
            "meeting_summary", "Meeting summary", "work", "Turn meeting notes into minutes and follow-up tasks",
            (Field("notes", "Meeting notes", "longtext", "Paste or dictate what was discussed.",
                   hint="You can speak your notes with the microphone"),
             Field("meeting_title", "Meeting title", "text", required=False)),
            (Step("draft", "draft_content", "Write the minutes and find action items", "Summary and actions"),
             Step("tasks", "create_tasks", "Add the action items to My Tasks", "Tasks saved to your account",
                  ("draft",), True),
             Step("pdf", "generate_pdf", "Create the PDF", "A readable PDF file", ("draft",), True),
             Step("docx", "generate_docx", "Create an editable Word document", "A .docx file", ("draft",))),
            drafting="Meeting minutes: a short summary, decisions, open questions. Put every follow-up action in "
                     "`actions`. Name an owner or date only when the notes do.",
        ),
        Workflow(
            "lesson_plan", "Lesson plan", "teaching", "Prepare a lesson plan with activities and questions",
            (
                Field("topic", "Topic", "text", "What is the topic?"),
                Field("grade", "Class", "text", "Which class is this for?"),
                Field("duration_minutes", "Duration (minutes)", "number", "How many minutes is the lesson?",
                      minimum=10, maximum=240),
                Field("objectives", "What pupils should learn", "longtext", required=False),
            ),
            (Step("draft", "draft_content", "Write the lesson plan", "Lesson plan text"),
             Step("pdf", "generate_pdf", "Create the PDF", "A readable PDF file", ("draft",)),
             Step("docx", "generate_docx", "Create an editable Word document", "A .docx file", ("draft",), True)),
            drafting="A lesson plan with learning goals, materials, a sequence of activities, an exercise, and "
                     "questions to check understanding. Describe pace in words such as 'short' or 'main activity' "
                     "rather than inventing minutes for each part.",
        ),
        Workflow(
            "message_draft", "Message or email", "communication",
            "Draft a message or email for you to send yourself",
            (
                Field("recipient", "Recipient", "text", "Who is this message for?"),
                Field("purpose", "What it should say", "longtext", "What do you want to tell them?"),
                Field("tone", "Tone", "choice", options=(("friendly", "Friendly"), ("formal", "Formal"),
                      ("firm", "Firm but polite")), assumption="friendly"),
            ),
            (Step("draft", "draft_content", "Write the message", "A draft you can copy"),
             Step("docx", "generate_docx", "Save it as a Word document", "A .docx file", ("draft",), True)),
            drafting="One ready-to-send message. Put the full message in a single section with no heading. "
                     "Use the requested tone. No placeholders for facts that were not supplied; leave them out.",
        ),
        Workflow(
            "action_plan", "Work plan and checklist", "planning",
            "Break any goal, season or project into ordered tasks and a checklist",
            (
                Field("goal", "Goal", "text", "What do you want to get done?"),
                Field("activities", "Activities you already know", "list",
                      "Which activities should be included?", hint="Separate with commas, in order"),
                Field("start_date", "Start date", "date", "When do you start?"),
                Field("target_date", "Finish by", "date", "When should it be finished?"),
            ),
            (Step("schedule", "build_schedule", "Spread the activities between your dates", "A dated checklist"),
             Step("tasks", "create_tasks", "Add each activity to My Tasks", "Tasks saved to your account",
                  ("schedule",)),
             Step("pdf", "generate_pdf", "Create a printable checklist", "A readable PDF file", ("schedule",)),
             Step("xlsx", "generate_xlsx", "Create the checklist as a spreadsheet", "An .xlsx file",
                  ("schedule",), True)),
        ),
        Workflow(
            "document", "Document or report", "work", "Write a short document or report from your information",
            (
                Field("title", "Title", "text", "What should the document be called?"),
                Field("content", "Information to include", "longtext", "What information should it contain?",
                      hint="Only what you give here will be used"),
                Field("audience", "Reader", "text", required=False),
            ),
            (Step("draft", "draft_content", "Write the document from your information", "Document text"),
             Step("pdf", "generate_pdf", "Create the PDF", "A readable PDF file", ("draft",)),
             Step("docx", "generate_docx", "Create an editable Word document", "A .docx file", ("draft",), True)),
            drafting="A clear, well-organised document that uses only the supplied information.",
        ),
        Workflow(
            "reminder", "Reminder", "planning", "Set a reminder inside SAKSHAM",
            (Field("reminder_text", "Reminder", "text", "What should I remind you about?"),
             Field("remind_at", "When", "datetime", "When should I remind you?")),
            (Step("reminders", "create_reminders", "Save the reminder", "A reminder inside SAKSHAM"),
             Step("tasks", "create_tasks", "Add it to My Tasks", "A task saved to your account", (), True)),
        ),
    )
}


# ---- values -------------------------------------------------------------------------


class BadValue(ValueError):
    pass


def number(raw: Any) -> Decimal:
    text = ascii_digits(str(raw)).replace(",", "").replace("₹", "").replace("%", "").strip()
    try:
        value = Decimal(text)
    except InvalidOperation:
        raise BadValue("Enter a number.") from None
    if not value.is_finite():
        raise BadValue("Enter a number.")
    return value


def plain(value: Decimal) -> str:
    return format(value.normalize(), "f") if value else "0"


def coerce(f: Field, raw: Any, tz: str = "Asia/Kolkata") -> Any:
    """Turn a form or model value into its stored JSON form, or explain what is wrong."""
    raw = tidy_all(raw)
    if f.kind == "items":
        return _items(raw)
    if f.key == "customer_gstin":
        try:
            return gstin(str(raw))
        except ValueError as exc:
            raise BadValue(str(exc)) from None
    if f.kind == "list":
        parts = raw if isinstance(raw, list) else str(raw).replace("\n", ",").replace("،", ",").split(",")
        values = list(dict.fromkeys(str(p).strip()[:120] for p in parts if str(p).strip()))
        if not values:
            raise BadValue("Add at least one.")
        return values[:20]
    if f.kind in ("number", "money") or f.key == "gst_rate":
        value = number(raw)
        if f.minimum is not None and value < Decimal(str(f.minimum)):
            raise BadValue(f"Must be at least {plain(Decimal(str(f.minimum)))}.")
        if value > Decimal(str(f.maximum if f.maximum is not None else 10**10)):
            raise BadValue("That number is too large.")
        return plain(value)
    text = str(raw).strip()
    if not text:
        raise BadValue("This is needed.")
    if f.kind == "date":
        try:
            day = date.fromisoformat(text[:10])
        except ValueError:
            raise BadValue("Choose a date.") from None
        today = datetime.now(ZoneInfo(tz)).date()
        if f.key == "target_date" and day <= today:
            raise BadValue("Choose a date in the future.")
        if day > today + timedelta(days=730):
            raise BadValue("Choose a date within two years.")
        return day.isoformat()
    if f.kind == "datetime":
        try:
            when = datetime.fromisoformat(text)
        except ValueError:
            raise BadValue("Choose a date and time.") from None
        when = when if when.tzinfo else when.replace(tzinfo=ZoneInfo(tz))
        if when <= datetime.now(ZoneInfo(tz)):
            raise BadValue("Choose a time in the future.")
        return when.isoformat()
    if f.kind == "choice":
        allowed = {k for k, _ in f.options}
        if text not in allowed:
            raise BadValue("Choose one of the options.")
        return text
    return text[: 8000 if f.kind == "longtext" else 300]


def _items(raw: Any) -> list[dict]:
    if not isinstance(raw, list) or not raw:
        raise BadValue("Add at least one item.")
    out = []
    for item in raw[:50]:
        if not isinstance(item, dict):
            raise BadValue("Every item needs a name.")
        name = str(item.get("name") or "").strip()[:160]
        if not name:
            raise BadValue("Every item needs a name.")
        row: dict[str, Any] = {"name": name}
        for key in ("quantity", "unit_price"):
            value = item.get(key)
            if value in (None, ""):
                row[key] = None
                continue
            amount = number(value)
            if amount < 0 or (key == "quantity" and amount == 0) or amount > 10**9:
                raise BadValue(f"Check the {key.replace('_', ' ')} for {name}.")
            row[key] = plain(amount)
        if code := re.sub(r"\s", "", ascii_digits(str(item.get("hsn") or ""))):
            if not re.fullmatch(r"\d{4}|\d{6}|\d{8}", code):
                raise BadValue(f"The HSN or SAC code for {name} has 4, 6 or 8 digits.")
            row["hsn"] = code
        out.append(row)
    return out


def is_complete(f: Field, value: Any) -> bool:
    if f.kind == "items":
        return bool(value) and all(i["quantity"] is not None and i["unit_price"] is not None for i in value)
    return value not in (None, "", [])


def missing_fields(workflow: Workflow, ledger: dict) -> list[Field]:
    return [f for f in workflow.fields if f.required and not is_complete(f, ledger.get(f.key, {}).get("value"))]


def values(ledger: dict) -> dict[str, Any]:
    return {k: v["value"] for k, v in ledger.items()}
