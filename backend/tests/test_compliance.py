"""Privacy, consent and GST rules."""

import io
import uuid
from datetime import timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from pypdf import PdfReader
from sqlalchemy import select, update

from app import compliance
from app.core.config import get_settings
from app.core.db import SessionLocal
from app.execution import calc
from app.main import app
from app.models import Execution, IntegrationEvent, User, now

from test_lifecycle import reading, start
from test_solutions import PRICED, asked, finish


def make(body: str) -> str:
    """A GSTIN with a correct check character. The businesses are invented."""
    for c in compliance._ALPHABET:
        try:
            return compliance.gstin(body + c)
        except ValueError:
            continue
    raise AssertionError(body)


KERALA, TAMIL_NADU = make("32ABCPE1234F1Z"), make("33ABCPE1234F1Z")
AADHAAR = next(n for n in (f"23412341234{d}" for d in range(10)) if compliance._aadhaar(n))
CARD = "4111 1111 1111 1111"
INVOICE = PRICED | {"invoice_number": "2026-27/001", "delivery_charge": "0"}


def levels(ex: dict) -> dict:
    return {x["key"]: x["level"] for x in ex["compliance"]}


# ---- numbers that can harm a person


def test_a_published_gstin_passes_and_a_typing_mistake_does_not():
    assert compliance.gstin("27aapfu0939f1zv") == "27AAPFU0939F1ZV"  # the usual worked example of the check digit
    for wrong in ("27AAPFU0939F1ZW", "28AAPFU0939F1ZV", "99AAPFU0939F1ZV", "27AAPFU0939F1Z", ""):
        with pytest.raises(ValueError):
            compliance.gstin(wrong)


@pytest.mark.parametrize("text,found", [
    (f"Aadhaar {AADHAAR}", ["Aadhaar number"]), (f"{AADHAAR[:4]} {AADHAAR[4:8]} {AADHAAR[8:]}.", ["Aadhaar number"]),
    (AADHAAR.translate(str.maketrans("0123456789", "०१२३४५६७८९")), ["Aadhaar number"]),
    (f"pay with {CARD}", ["card number"]), ("PAN ABCPE1234F", ["PAN"]),
    (f"GSTIN {KERALA}", []), ("call 98470 12345", []), ("order 234123412340001", []), ("₹2,34,12,341.00 for 20 chairs", []),
    ("invoice 2026-27/001 on 2027-01-01", []), ("1111 1111 1111 1111", []),
])
def test_identity_numbers_are_found_and_ordinary_numbers_are_not(text, found):
    assert compliance.private_numbers(text) == found


def test_hiding_keeps_only_the_end():
    said = compliance.hide_numbers(f"ID {AADHAAR}, card {CARD}, 20 chairs")
    assert said == f"ID XXXXXXXX{AADHAAR[-4:]}, card XXXX XXXX XXXX 1111, 20 chairs"
    assert compliance.private_numbers(said) == []


def test_an_aadhaar_number_is_not_sent_without_a_decision(client, fake, wait):
    fake.readings = [reading("message_draft")]
    text = f"Draft a message with my Aadhaar {AADHAAR}"
    r = client.post("/api/instructions", json={"text": text})
    assert r.status_code == 409 and r.json()["detail"]["private"] == ["Aadhaar number"]
    assert fake.calls == [] and client.get("/api/conversations").json() == []
    eid = start(client, text=text, private="hide")
    wait(client, eid, "needs_clarification")
    assert AADHAAR not in str(fake.calls) and AADHAAR not in client.get(f"/api/executions/{eid}").text


def test_serious_points_need_a_yes_and_stay_on_the_record(client, fake, wait):
    fake.draft = {"title": "Hello", "sections": [{"heading": "", "bullets": [], "paragraphs": [
        "Hello Asha, here are the details that you asked me to send to you today."]}]}
    eid, r = asked(client, wait, "message_draft", recipient="Asha", purpose=f"My card is {CARD}")
    assert levels(r.json())["private"] == "must"
    r = client.post(f"/api/executions/{eid}/approve", json={})
    assert r.status_code == 409 and "card number" in r.json()["detail"]
    assert client.get(f"/api/executions/{eid}").json()["status"] == "awaiting_approval"
    ex = finish(client, wait, eid, accept=["private"])
    assert next(x for x in ex["compliance"] if x["key"] == "private")["accepted"]
    receipt = client.get(f"/api/executions/{eid}/receipt").json()
    assert receipt["approvals"][0]["accepted_warnings"] == ["private"]
    assert "accepted" in {c["key"] for c in client.get("/api/compliance").json()["checks"]}


# ---- consent


def test_nothing_reaches_sarvam_before_consent(fake):
    with TestClient(app, headers={"x-saksham": "1"}) as c:
        assert not c.post("/api/auth/guest").json()["consent"]["active"]
        blocked = [c.post("/api/instructions", json={"text": "Quotation for 20 chairs"}),
                   c.post("/api/uploads", files={"file": ("a.txt", b"hello", "text/plain")}),
                   c.post("/api/voice/speak", json={"text": "hello"}),
                   c.post("/api/voice/transcribe", files={"file": ("a.webm", b"x" * 900, "audio/webm")}),
                   c.post("/api/studio/research", json={"question": "Is there a fee for Udyam?"}),
                   c.post("/api/voice-agent/session")]
        assert [r.status_code for r in blocked] == [403] * 6
        assert blocked[0].json()["detail"]["code"] == "consent" and fake.calls == []
        # The rights that do not depend on consent still work.
        assert c.get("/api/me/export").status_code == 200 and c.get("/api/tasks").status_code == 200
        assert c.post("/api/me/consent", json={"agreed": True}).json()["consent"]["active"]
        assert c.post("/api/instructions", json={"template": "reminder"}).status_code == 202


def test_consent_can_be_taken_back_and_an_old_notice_does_not_count(client):
    assert not client.post("/api/me/consent", json={"agreed": False}).json()["consent"]["active"]
    assert client.post("/api/instructions", json={"template": "reminder"}).status_code == 403
    assert client.get("/api/compliance").json()["checks"][0] | {"text": ""} == {
        "key": "consent", "level": "must", "title": "You have not agreed to the privacy notice", "text": "", "link": ""}
    client.post("/api/me/consent", json={"agreed": True})
    with SessionLocal() as db:
        db.execute(update(User).values(consent_version="2020-01-01"))
        db.commit()
    assert client.post("/api/instructions", json={"template": "reminder"}).status_code == 403


def test_the_notice_says_who_runs_the_site(client, monkeypatch):
    assert client.get("/api/public/operator").json()["name"] == ""
    monkeypatch.setattr(get_settings(), "operator_name", "Example Labs")
    monkeypatch.setattr(get_settings(), "grievance_email", "help@example.com")
    assert client.get("/api/public/operator").json()["name"] == "Example Labs"
    assert {c["key"]: c["level"] for c in client.get("/api/compliance").json()["checks"]}["contact"] == "ok"


def test_deleting_work_does_not_reset_the_limits(client, fake, wait):
    fake.readings = [reading("quotation")]
    eid = start(client, text="Quotation please")
    wait(client, eid, "needs_clarification")
    me = client.get("/api/me").json()["id"]

    def used():
        with SessionLocal() as db:
            return len(db.scalars(select(IntegrationEvent).where(IntegrationEvent.user_id == uuid.UUID(me))).all())
    before = used()
    assert before and client.delete(f"/api/executions/{eid}").status_code == 204 and used() == before


# ---- GST


@pytest.mark.parametrize("split", ["", "intra", "inter"])
@pytest.mark.parametrize("taxed", [True, False])
def test_the_spreadsheet_and_the_code_agree(split, taxed):
    """Work the sheet's own formulas out by hand, with prices that do not divide evenly."""
    from app.execution.documents import render_priced_xlsx
    labels = {k: k for k in ("Item", "Quantity", "Unit price", "Amount", "Total before GST", "GST", "Delivery", "Grand total")}
    t = calc.price([{"name": "a", "quantity": "3", "unit_price": "33.33", "hsn": "9401"},
                    {"name": "b", "quantity": "1", "unit_price": "0.05"}], "5", "10.10", taxed, split)
    ws = load_workbook(io.BytesIO(render_priced_xlsx("x", labels, t))).active
    rows = {ws.cell(r, 1).value: r for r in range(1, ws.max_row + 1)}
    taxes = [n for n in rows if n in ("GST", "CGST", "SGST/UTGST", "IGST")]
    assert taxes == {"": ["GST"], "intra": ["CGST", "SGST/UTGST"], "inter": ["IGST"]}[split]
    first, fee = rows["Total before GST"], rows["Delivery"]
    base = f"(D{first}+D{fee})" if taxed else f"D{first}"
    assert all(ws.cell(rows[n], 4).value == f"=ROUND({base}*C{rows[n]},2)" for n in taxes)
    assert ws.cell(rows["Grand total"], 4).value == f"=SUM(D{first}:D{rows['Grand total'] - 1})"
    taxable = Decimal("100.04") + (Decimal("10.10") if taxed else 0)
    tax = sum(calc.money(taxable * Decimal(str(ws.cell(rows[n], 3).value))) for n in taxes)
    assert Decimal(t["total"]) == Decimal("100.04") + Decimal("10.10") + tax
    assert sum(Decimal(a) for _, _, a in calc.tax_lines(t)) == Decimal(t["gst"])


def test_an_invoice_with_gst_needs_a_gstin(client, wait):
    eid, r = asked(client, wait, "invoice", **INVOICE)
    assert levels(r.json())["gstin"] == "must"
    assert client.post(f"/api/executions/{eid}/approve", json={}).status_code == 409
    r = client.post(f"/api/executions/{eid}/answers", json={"values": {"gst_rate": "0"}})
    assert "gstin" not in levels(r.json())
    assert finish(client, wait, eid)["result"]["document"]["title"] == "Invoice"


@pytest.mark.parametrize("customer,taxes", [(KERALA, ["CGST (9%)", "SGST/UTGST (9%)"]), (TAMIL_NADU, ["IGST (18%)"])])
def test_a_tax_invoice_shows_what_the_rules_ask_for(client, wait, customer, taxes):
    client.patch("/api/me", json={"organisation": "Example Stores", "gstin": KERALA, "address": "1 Example Road, Kollam"})
    eid, r = asked(client, wait, "invoice", **(INVOICE | {
        "customer_gstin": customer.lower(), "customer_address": "2 Example Street",
        "items": [{"name": "Chair", "quantity": "2", "unit_price": "100", "hsn": "9401"}], "delivery_charge": "50"}))
    assert levels(r.json())["particulars"] == "ok" and "must" not in levels(r.json()).values()
    assert r.json()["preview"]["total"] == "₹295.00"  # (200 + 50) at 18%
    ex = finish(client, wait, eid)
    assert ex["status"] == "completed", ex["error_message"]
    doc = ex["result"]["document"]
    assert doc["title"] == "Tax invoice" and [k for k, _ in doc["totals"] if "GST (" in k] == taxes
    pdf = client.get(f"/api/files/{next(f['id'] for f in ex['files'] if f['file_type'] == 'pdf')}/download").content
    text = PdfReader(io.BytesIO(pdf)).pages[0].extract_text()
    for wanted in ("Example Stores", KERALA, customer, "9401", "1 Example Road", "2026-27/001", "295.00", "reverse charge",
                   compliance.STATES[customer[:2]]):
        assert wanted in text, wanted


def test_a_registered_seller_without_tax_gives_a_bill_of_supply(client, wait):
    client.patch("/api/me", json={"gstin": KERALA})
    eid, _ = asked(client, wait, "invoice", **(INVOICE | {"gst_rate": "0"}))
    assert finish(client, wait, eid)["result"]["document"]["title"] == "Bill of supply"


def test_an_invoice_number_is_used_once_a_year(client, other, wait):
    plain = INVOICE | {"gst_rate": "0"}
    first, r = asked(client, wait, "invoice", **plain)
    finish(client, wait, first)
    eid, r = asked(client, wait, "invoice", **plain)
    assert levels(r.json())["number_used"] == "must"
    assert levels(asked(other, wait, "invoice", **plain)[1].json())["number_used"] == "ok"  # somebody else's numbers
    with SessionLocal() as db:
        db.execute(update(Execution).where(Execution.id == uuid.UUID(first)).values(started_at=now() - timedelta(days=366)))
        db.commit()
    assert levels(client.get(f"/api/executions/{eid}").json())["number_used"] == "ok"


def test_later_changes_in_settings_do_not_alter_approved_work(client, wait):
    client.patch("/api/me", json={"gstin": KERALA})
    eid, _ = asked(client, wait, "invoice", **(INVOICE | {"place_of_supply": "32"}))
    finish(client, wait, eid)
    client.patch("/api/me", json={"gstin": ""})
    assert client.get(f"/api/executions/{eid}").json()["understanding"]["seller"]["gstin"] == KERALA


def test_a_wrong_gstin_is_refused_everywhere(client, wait):
    assert client.patch("/api/me", json={"gstin": "32ABCPE1234F1ZZZ"}).status_code == 422
    _, r = asked(client, wait, "invoice", **(INVOICE | {"customer_gstin": KERALA[:-1] + ("A" if KERALA[-1] != "A" else "B")}))
    assert r.status_code == 422 and "customer_gstin" in r.json()["detail"]["fields"]


def test_the_website_shows_the_same_notice_version():
    from pathlib import Path
    text = (Path(__file__).parents[2] / "lib" / "content.ts").read_text(encoding="utf8")
    assert f'NOTICE_VERSION = "{compliance.NOTICE_VERSION}"' in text
