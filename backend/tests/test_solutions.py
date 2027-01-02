"""The six kinds of work in the Solutions menu, each under awkward but realistic conditions."""

import io
import json
import uuid
from datetime import date, timedelta

import pytest
from pypdf import PdfReader
from sqlalchemy import select, update

from app.core.db import SessionLocal
from app.execution import calc, documents, engine
from app.models import ActivityLog, Execution, Upload, now

from test_lifecycle import reading, start


def day(n: int) -> str:
    return (date.today() + timedelta(days=n)).isoformat()


def asked(c, wait, template: str, **answers):
    """Open a template, answer its questions and return the reply."""
    eid = start(c, template=template)
    wait(c, eid, "needs_clarification")
    return eid, c.post(f"/api/executions/{eid}/answers", json={"values": answers})


def finish(c, wait, eid: str, **body) -> dict:
    r = c.post(f"/api/executions/{eid}/approve", json=body)
    assert r.status_code == 202, r.text
    return wait(c, eid, "completed", "failed")


PRICED = {"customer_name": "Ravi Traders", "gst_rate": "18", "items": [{"name": "Chair", "quantity": "2", "unit_price": "100"}]}


# ---- 1. quotations and invoices


@pytest.mark.parametrize("items", [["chair"], [None], [5], "chair", {"name": "chair"}])
def test_items_of_the_wrong_shape_are_refused_politely(client, wait, items):
    _, r = asked(client, wait, "quotation", **(PRICED | {"items": items}))
    assert r.status_code == 422


def test_a_detail_that_is_optional_can_be_removed(client, wait):
    given = {"client_name": "Asha", "project": "A shop website", "deliverables": "Site", "price": "50000",
             "timeline": "6 weeks", "terms": "Half in advance"}
    eid, r = asked(client, wait, "proposal", **given)
    assert r.json()["status"] == "awaiting_approval"
    r = client.post(f"/api/executions/{eid}/answers", json={"values": {"terms": ""}})
    assert next(f for f in r.json()["facts"] if f["key"] == "terms")["value"] in (None, "")


# ---- 2. reports and minutes


@pytest.mark.parametrize("bad", ["\x00", "\x0b", "\x1f", "\ud800"])
def test_pasted_control_characters_do_not_break_a_report(client, fake, wait, bad):
    fake.draft = {"title": "Stock" + bad, "actions": [], "sections": [
        {"heading": "Summary", "paragraphs": ["We counted the stock and found " + bad + "no gaps in it at all."], "bullets": []}]}
    eid = start(client, template="document")
    wait(client, eid, "needs_clarification")
    body = json.dumps({"values": {"title": "Stock" + bad + "report", "content": "Counted stock." + bad + " No gaps."}})
    r = client.post(f"/api/executions/{eid}/answers", content=body, headers={"content-type": "application/json"})
    assert r.status_code == 200, r.text
    ex = finish(client, wait, eid)
    assert ex["status"] == "completed", ex["error_message"]
    assert {f["file_type"] for f in ex["files"]} == {"pdf", "docx"}


def test_a_long_urdu_report_runs_over_the_page(fake):
    text = "یہ ایک لمبی رپورٹ ہے جس میں بہت سے الفاظ ہیں " * 180
    pdf = documents.render_pdf({"title": "رپورٹ", "sections": [{"heading": "خلاصہ", "paragraphs": [text], "bullets": []}]})
    assert len(PdfReader(io.BytesIO(pdf)).pages) >= 2


# ---- 3. study and work plans


@pytest.mark.parametrize("extra", [
    {"subjects": ", ".join(f"Subject {n}" for n in range(12)), "target_date": day(3), "hours_per_day": "1", "days_off": "none"},
    {"subjects": "Maths", "target_date": day(1), "hours_per_day": "1",
     "days_off": "weekend", "_weekday": True},
])
def test_a_study_plan_that_cannot_work_is_caught_before_approval(client, wait, extra, monkeypatch):
    if extra.pop("_weekday", False):
        n = next(n for n in range(1, 8) if (date.today() + timedelta(days=n)).weekday() == 6)
        if n > 2:
            pytest.skip("the next days include a weekday")
        extra["target_date"] = day(n)
    _, r = asked(client, wait, "study_plan", goal="Exams", **extra)
    assert r.status_code == 422, r.json()["status"]


def test_a_work_plan_cannot_start_a_century_ago(client, wait):
    _, r = asked(client, wait, "action_plan", goal="Season", activities="Sow, Weed", start_date="1900-01-01",
                 target_date=day(30))
    assert r.status_code == 422


def test_a_plan_left_until_its_date_passed_does_not_start(client, wait):
    eid, r = asked(client, wait, "study_plan", goal="Exams", subjects="Maths", target_date=day(5), hours_per_day="1")
    assert r.json()["status"] == "awaiting_approval"
    with SessionLocal() as db:
        ex = db.get(Execution, uuid.UUID(eid))
        ex.ledger = ex.ledger | {"target_date": {"value": day(-1), "source": "answered", "evidence": ""}}
        db.commit()
    r = client.post(f"/api/executions/{eid}/approve", json={})
    assert r.status_code == 409 and client.get(f"/api/executions/{eid}").json()["status"] == "awaiting_approval"


@pytest.mark.parametrize("n,span", [(1, 1), (20, 1), (20, 3), (3, 700)])
def test_work_plans_always_stay_inside_their_dates(n, span):
    first, last = date.today(), date.today() + timedelta(days=span - 1)
    rows = calc.activity_schedule([f"a{i}" for i in range(n)], first, last)["activities"]
    assert all(first.isoformat() <= r["start"] <= r["end"] <= last.isoformat() for r in rows)


# ---- 4. reading documents


def send_text(c, data: bytes):
    return c.post("/api/uploads", files={"file": ("notes.txt", data, "text/plain")})


@pytest.mark.parametrize("data", [b"", b"  \n "])
def test_an_empty_document_says_so(client, data):
    r = send_text(client, data)
    assert r.status_code == 422 or r.json()["status"] == "failed"


@pytest.mark.parametrize("encoding", ["utf-16", "utf-8-sig"])
def test_text_saved_by_windows_notepad_is_read(client, encoding):
    uid = send_text(client, "കസേര 20 chairs".encode(encoding)).json()["id"]
    assert client.get(f"/api/uploads/{uid}").json()["excerpt"] == "കസേര 20 chairs"


def test_a_document_with_a_null_byte_is_kept_clean(client):
    uid = send_text(client, b"Twenty\x00 chairs").json()["id"]
    assert "\x00" not in client.get(f"/api/uploads/{uid}").json()["excerpt"]


def test_an_upload_lost_in_a_restart_is_not_left_spinning(client):
    uid = send_text(client, b"Twenty chairs").json()["id"]
    with SessionLocal() as db:
        db.execute(update(Upload).values(status="processing", created_at=now() - timedelta(hours=1)))
        db.commit()
    engine.recover()
    assert client.get(f"/api/uploads/{uid}").json()["status"] == "failed"


def test_a_report_on_an_attached_document_uses_its_text(client, fake, wait):
    uid = send_text(client, b"The shop sold 40 chairs in June. Stock is low.").json()["id"]
    fake.readings = [reading("document", [("title", "June sales", "June")])]
    eid = start(client, text="Write a short report from this document", upload_id=uid)
    ex = wait(client, eid, "needs_clarification", "awaiting_approval")
    content = next(f for f in ex["facts"] if f["key"] == "content")
    assert ex["status"] == "awaiting_approval" and "40 chairs" in content["value"] and content["source"] == "document"


# ---- 5. messages and emails


def test_a_message_never_carries_an_invented_figure(client, fake, wait):
    fake.draft = {"title": "Hello", "sections": [{"heading": "", "bullets": [], "paragraphs": [
        "Hello Asha, your order is ready. Please pay 9999 rupees by tomorrow and come to the shop."]}]}
    eid, r = asked(client, wait, "message_draft", recipient="Asha", purpose="Her order is ready")
    ex = finish(client, wait, eid)
    assert "9999" not in str(ex["result"]["document"]) and "[to confirm]" in str(ex["result"]["document"])


@pytest.mark.parametrize("ending", ["Thanks, SAKSHAM", "Thanks,\nThe SAKSHAM Team", "SAKSHAM"])
def test_a_message_is_never_signed_by_the_app(client, fake, wait, ending):
    """A live model did this when the sender's name was not known."""
    fake.draft = {"title": "SAKSHAM Message", "sections": [{"heading": "", "bullets": [], "paragraphs": [
        "Hello Asha, was the sample chair you took last week comfortable?", ending]}]}
    eid, _ = asked(client, wait, "message_draft", recipient="Asha", purpose="Ask about the sample chair")
    document = finish(client, wait, eid)["result"]["document"]
    said = document["sections"][0]["paragraphs"]
    assert document["title"] == "Message" and "saksham" not in str(said).casefold() and said[0].endswith("comfortable?") and all(said)


@pytest.mark.parametrize("text,recipient,purpose,missing", [
    ("Draft a follow-up message to a customer", "a customer", "follow-up", {"recipient", "purpose"}),
    ("Write a polite email to my landlord", "my landlord", "Write a polite email", {"purpose"}),
    ("Write to Ravi and ask if the chair is ready", "Ravi", "ask if the chair is ready", set()),
])
def test_a_vague_message_is_asked_about_not_written_empty(client, fake, wait, text, recipient, purpose, missing):
    """Live readers sometimes took "a customer" and "follow-up" as the details, and the message said nothing."""
    fake.readings = [reading("message_draft", [("recipient", recipient, recipient), ("purpose", purpose, purpose)])]
    eid = client.post("/api/instructions", json={"text": text}).json()["execution_id"]
    ex = wait(client, eid, "needs_clarification", "awaiting_approval")
    assert {f["key"] for f in ex["facts"] if f["source"] == "missing"} == missing
    assert ex["status"] == ("needs_clarification" if missing else "awaiting_approval")


# ---- 6. tasks and automations


def auto(c, **trigger):
    return c.post("/api/automations", json={"name": "x", "trigger": trigger, "action": {"type": "create_task", "title": "y"}})


def test_a_date_that_does_not_exist_is_refused(client):
    r = auto(client, type="once", date="2027-02-31")
    assert r.status_code == 422


@pytest.mark.parametrize("due", ["0001-01-01T00:00:00", "9999-12-31T23:59:59"])
def test_dates_at_the_edge_of_time_do_not_crash(client, due):
    assert client.post("/api/tasks", json={"title": "x", "due_at": due}).status_code in (201, 422)
    assert client.get("/api/overview").status_code == 200


def test_a_blank_title_is_refused(client):
    assert client.post("/api/tasks", json={"title": "   "}).status_code == 422


@pytest.mark.parametrize("path", ["files", "executions", "activity"])
def test_a_negative_limit_is_refused(client, path):
    assert client.get(f"/api/{path}?limit=-1").status_code == 422


# ---- privacy


def test_the_activity_record_does_not_repeat_what_you_said(client, fake, wait):
    """The Trust page promises this."""
    fake.readings = [reading("quotation")]
    eid = start(client, text="Quotation for Meenakshi Pillai of Kollam")
    wait(client, eid, "needs_clarification")
    with SessionLocal() as db:
        said = " ".join(db.scalars(select(ActivityLog.summary).where(ActivityLog.execution_id == uuid.UUID(eid))))
    assert "Meenakshi" not in said


def test_finished_work_can_be_deleted_by_its_owner_only(client, other, wait):
    eid, _ = asked(client, wait, "quotation", **PRICED)
    fid = finish(client, wait, eid)["files"][0]["id"]
    assert other.delete(f"/api/executions/{eid}").status_code == 404
    assert client.delete(f"/api/executions/{eid}").status_code == 204
    assert client.get(f"/api/executions/{eid}").status_code == 404
    assert client.get(f"/api/files/{fid}/download").status_code == 404
