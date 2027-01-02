import io
from datetime import date, timedelta

from pypdf import PdfReader
from sqlalchemy import select

from app.core.db import SessionLocal
from app.models import Execution


def reading(workflow, facts=(), items=(), reply=""):
    return {"workflow": workflow, "title": "Office chairs", "summary": "Wants something.", "reply": reply,
            "facts": [{"key": k, "value": v, "evidence": e} for k, v, e in facts],
            "items": [{"name": n, "quantity": q, "unit_price": p, "evidence": e} for n, q, p, e in items]}


def start(c, **body):
    r = c.post("/api/instructions", json=body)
    assert r.status_code == 202, r.text
    return r.json()["execution_id"]


def test_quotation_from_vague_request_to_verified_files(client, fake, wait):
    # The model tries to invent a price and a customer. Neither may survive.
    fake.readings = [reading("quotation", [("customer_name", "Acme Ltd", "Acme Ltd")],
                             [("Office chair", "20", "3999", "twenty office chairs")])]
    eid = start(client, text="Prepare a quotation for twenty office chairs")
    ex = wait(client, eid, "needs_clarification")
    assert {"customer_name", "items", "gst_rate"} <= {q["key"] for q in ex["questions"] if q["required"]}
    assert next(q for q in ex["questions"] if q["key"] == "items")["value"][0]["unit_price"] is None
    assert len(ex["understanding"]["rejected"]) == 2

    # A half answer is refused and nothing is lost.
    bad = client.post(f"/api/executions/{eid}/answers", json={"values": {
        "items": [{"name": "Office chair", "quantity": "20", "unit_price": ""}]}})
    assert bad.status_code == 422 and "items" in bad.json()["detail"]["fields"]

    ex = client.post(f"/api/executions/{eid}/answers", json={"values": {
        "items": [{"name": "Office chair", "quantity": "20", "unit_price": "4500"}],
        "customer_name": "Ravi Traders", "gst_rate": "18", "delivery_charge": "500"}}).json()
    assert ex["status"] == "awaiting_approval"
    assert ex["preview"]["total"] == "₹1,06,790.00"
    assert ex["files"] == []  # nothing happens before approval

    assert client.post(f"/api/executions/{eid}/approve", json={"skip": ["xlsx", "pdf"]}).status_code == 202
    assert client.post(f"/api/executions/{eid}/approve", json={}).status_code == 409  # double click
    ex = wait(client, eid, "completed", "failed")
    assert ex["status"] == "completed", ex["error_message"]
    # Only optional steps can be skipped.
    assert {s["key"]: s["status"] for s in ex["steps"]} == {"totals": "done", "pdf": "done", "xlsx": "skipped"}
    assert ex["verification"]["passed"] == ex["verification"]["total"] >= 4
    assert ex["verification"]["judgement"] == {"fulfils": 0.95, "invented": 0.04}
    pdf = client.get(f"/api/files/{ex['files'][0]['id']}/download")
    text = PdfReader(io.BytesIO(pdf.content)).pages[0].extract_text()
    assert "Ravi Traders" in text and "1,06,790.00" in text
    assert {"approved", "tool_done", "completed"} <= {e["event_type"] for e in ex["events"]}
    assert "Sarvam Prism" in {c["product"] for c in ex["sarvam_calls"]}


def test_price_given_later_keeps_the_quantity(client, fake, wait):
    fake.readings = [reading("quotation", items=[("Office chair", "20", "", "20 office chairs")])]
    r = client.post("/api/instructions", json={"text": "Quotation for 20 office chairs"}).json()
    wait(client, r["execution_id"], "needs_clarification")
    fake.readings = [reading("quotation", [("customer_name", "Ravi", "Ravi"), ("gst_rate", "18", "18%")],
                             [("chair", "", "4500", "4500 each")])]
    again = start(client, text="4500 each for Ravi, GST 18%", conversation_id=r["conversation_id"])
    assert again == r["execution_id"]
    ex = wait(client, again, "awaiting_approval")
    assert ex["preview"]["subtotal"] == "₹90,000.00"


def test_study_plan_creates_tasks_reminders_and_files(client, fake, wait):
    eid = start(client, template="study_plan")
    wait(client, eid, "needs_clarification")
    target = (date.today() + timedelta(days=30)).isoformat()
    r = client.post(f"/api/executions/{eid}/answers", json={"values": {
        "goal": "Full-stack development", "subjects": "React, Node.js, SQL", "target_date": target, "hours_per_day": 2}})
    assert r.status_code == 200, r.text
    client.post(f"/api/executions/{eid}/approve", json={})
    ex = wait(client, eid, "completed", "failed")
    assert ex["status"] == "completed", ex["error_message"]
    assert len(client.get("/api/tasks").json()) == ex["result"]["tasks"] > 7
    assert ex["result"]["reminders"] == 7
    assert {f["file_type"] for f in ex["files"]} == {"pdf", "xlsx"}
    assert "/v2/chat/completions" not in {p for p, _ in fake.calls}  # a template needs no guessing


def test_draft_with_invented_figure_is_redacted(client, fake, wait):
    fake.draft = {"title": "Proposal", "actions": [], "sections": [
        {"heading": "Price", "paragraphs": ["We will build your website for ₹45,000 with a 20% discount and care."],
         "bullets": []}]}
    eid = start(client, template="proposal")
    wait(client, eid, "needs_clarification")
    client.post(f"/api/executions/{eid}/answers", json={"values": {
        "client_name": "Meera", "project": "Website", "deliverables": "Design, Code", "price": "45000",
        "timeline": "6 weeks"}})
    client.post(f"/api/executions/{eid}/approve", json={})
    ex = wait(client, eid, "completed", "failed")
    assert ex["status"] == "completed", ex["error_message"]
    body = ex["result"]["document"]["sections"][0]["paragraphs"][0]
    assert "45,000" in body and "20%" not in body and "[to confirm]" in body


def test_failed_step_can_be_retried_without_repeating_finished_work(client, fake, wait, monkeypatch):
    from app.execution import tools

    eid = start(client, template="action_plan")
    wait(client, eid, "needs_clarification")
    client.post(f"/api/executions/{eid}/answers", json={"values": {
        "goal": "Paddy season", "activities": "Clear field, Sow, Weed", "start_date": date.today().isoformat(),
        "target_date": (date.today() + timedelta(days=20)).isoformat()}})
    real = tools.documents.render_pdf
    monkeypatch.setattr(tools.documents, "render_pdf", lambda d: b"%PDF-broken")
    client.post(f"/api/executions/{eid}/approve", json={})
    ex = wait(client, eid, "failed")
    assert "Check failed" in ex["error_message"] and ex["files"] == []
    assert len(client.get("/api/tasks").json()) == 3
    monkeypatch.setattr(tools.documents, "render_pdf", real)
    client.post(f"/api/executions/{eid}/retry")
    ex = wait(client, eid, "completed")
    assert len(client.get("/api/tasks").json()) == 3  # not six


def test_greeting_is_answered_without_a_task(client, fake, wait):
    fake.readings = [reading("none", reply="നമസ്കാരം!")]
    eid = start(client, text="നമസ്കാരം")
    ex = wait(client, eid, "completed")
    conv = client.get(f"/api/conversations/{ex['conversation_id']}").json()
    assert conv["messages"][-1]["content"] == "നമസ്കാരം!" and ex["language"] == "ml-IN"


def test_questions_are_translated_but_figures_never_change(client, fake, wait):
    fake.translate = lambda text, target: "വില 999" if text == "Item" else "മലയാളം"
    eid = start(client, template="quotation", language="ml-IN")
    ex = wait(client, eid, "needs_clarification")
    assert ex["questions"][0]["question"] == "മലയാളം"
    from app.integrations.sarvam import CallContext, sarvam

    assert sarvam.translate(CallContext(), "Item", "ml-IN") == "Item"


def test_sarvam_outage_is_reported_and_recoverable(client, fake, wait):
    fake.fail["/v2/chat/completions"] = [403, 403]  # both readers
    fake.readings = [reading("reminder")]
    eid = start(client, text="Remind me")
    ex = wait(client, eid, "failed")
    assert "API key" in ex["error_message"]
    client.post(f"/api/executions/{eid}/retry")
    wait(client, eid, "needs_clarification")


def test_one_reader_is_enough_when_the_other_is_down(client, fake, wait):
    fake.fail_model = "sarvam-105b"
    fake.readings = [reading("reminder")]
    eid = start(client, text="Remind me")
    ex = wait(client, eid, "needs_clarification")
    assert [c["product"] for c in ex["sarvam_calls"] if c["status"] == "ok" and "Understand" in c["purpose"]] == ["Token Factory"]


def test_every_label_a_document_uses_is_sent_for_translation(client, fake, wait):
    fake.translate = lambda text, target: "\n".join(f"«{x}»" for x in text.split("\n"))
    fake.readings = [reading("quotation", [("customer_name", "Ravi", "Ravi"), ("gst_rate", "18", "18% GST")],
                             [("chairs", "20", "2500", "20 chairs at 2500")])]
    eid = start(client, text="Quotation for Ravi for 20 chairs at 2500 with 18% GST", language="ml-IN")
    wait(client, eid, "awaiting_approval")
    client.post(f"/api/executions/{eid}/approve", json={})
    ex = wait(client, eid, "completed", "failed")
    assert ex["status"] == "completed", ex["error_message"]
    assert {f["filename"].rsplit(".")[-1] for f in ex["files"]} == {"pdf", "xlsx"}
    totals = [name for name, _ in ex["result"]["document"]["totals"]]
    assert totals[0] == "«Total before GST»" and all("«" in t for t in totals)


def test_a_settled_task_always_has_its_message(client, fake, wait):
    """The page stops refreshing when a task settles, so a status saved ahead of its message is never explained."""
    seen = []

    def translate(text, target):
        if text.startswith(("I can do that", "Here is my plan", "Done.")):
            with SessionLocal() as db:
                seen.append(db.scalar(select(Execution.status).order_by(Execution.created_at.desc())))
        return text

    fake.translate = translate
    client.patch("/api/me", json={"response_language": "te-IN"})
    r = client.post("/api/instructions", json={"template": "quotation", "language": "te-IN"}).json()
    eid = r["execution_id"]
    wait(client, eid, "needs_clarification")
    client.post(f"/api/executions/{eid}/answers", json={"values": {
        "customer_name": "Ravi", "items": [{"name": "Chair", "quantity": "2", "unit_price": "10"}], "gst_rate": "18"}})
    wait(client, eid, "awaiting_approval")
    client.post(f"/api/executions/{eid}/approve", json={})
    wait(client, eid, "completed", "failed")
    assert len(seen) >= 2 and not {"needs_clarification", "completed"} & set(seen[:1] + seen[-1:])
    kinds = [m["meta"].get("kind") for m in client.get(f"/api/conversations/{r['conversation_id']}").json()["messages"]]
    assert kinds == ["clarify", "plan", "result"]
