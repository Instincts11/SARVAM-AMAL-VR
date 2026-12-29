"""Two models read each request. These tests make them disagree."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.ai.understanding import _next_occurrence, understand
from app.integrations.sarvam import CallContext

TZ = "Asia/Kolkata"
CHAIRS = "Quotation for Ravi for 20 chairs at 2500, deliver to shop 45"


def reading(workflow="quotation", facts=(), items=()):
    return {"workflow": workflow, "title": "T", "summary": "S", "reply": "",
            "facts": [dict(zip(("key", "value", "evidence"), f, strict=True)) for f in facts],
            "items": [dict(zip(("name", "quantity", "unit_price", "evidence"), i, strict=True)) for i in items]}


def read(text):
    return understand(CallContext(), text, language="en-IN", tz=TZ)


def test_second_reader_supplies_what_the_first_missed(fake):
    fake.readings = [reading(facts=[("customer_name", "", "")])]
    fake.second = reading(facts=[("customer_name", "Ravi", "Ravi")], items=[("chairs", "20", "2500", "20 chairs at 2500")])
    r = read(CHAIRS)
    assert r["ledger"]["customer_name"]["value"] == "Ravi"
    assert r["ledger"]["items"]["value"][0]["unit_price"] == "2500"
    assert r["route"]["readers"] == 2


def test_second_reader_cannot_bring_in_an_invented_price(fake):
    fake.readings = [reading(items=[("chairs", "20", "", "20 chairs")])]
    fake.second = reading(items=[("chairs", "20", "3999", "20 chairs")])
    r = read("Quotation for 20 chairs")
    assert r["ledger"]["items"]["value"][0]["unit_price"] is None
    assert r["rejected"]


def test_figures_the_readers_saw_differently_are_flagged(fake):
    fake.readings = [reading(items=[("chairs", "20", "2500", "20 chairs at 2500")])]
    fake.second = reading(items=[("chairs", "45", "2500", "20 chairs at 2500")])
    assert read(CHAIRS)["ledger"]["items"]["source"] == "interpreted"


def test_prism_settles_which_job_it_is(fake):
    fake.readings = [reading("document")]
    fake.second = reading("quotation", items=[("chairs", "20", "", "20 chairs")])
    assert fake.prism_choice == "quotation"
    r = read(CHAIRS)
    assert r["workflow"] == "quotation" and r["route"]["agrees"]


def test_a_translated_name_is_not_called_stated(fake):
    fake.readings = [reading(facts=[("customer_name", "Ravi Traders", "രവി ട്രേഡേഴ്സിന്")])]
    assert read("രവി ട്രേഡേഴ്സിന് 20 കസേര")["ledger"]["customer_name"]["source"] == "interpreted"


def test_a_day_without_a_year_is_the_coming_one():
    today = datetime.now(ZoneInfo(TZ)).date()
    past = today - timedelta(days=40)
    moved = _next_occurrence(past.isoformat(), f"on {past.day} {past:%B}", TZ)
    assert moved > today.isoformat() and moved[5:] == past.isoformat()[5:]
    assert _next_occurrence(past.isoformat(), f"{past.day} {past:%B %Y}", TZ) == past.isoformat()
    assert _next_occurrence(past.isoformat(), "yesterday", TZ) == past.isoformat()
