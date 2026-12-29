import pytest

from app.ai.understanding import Fact, Item, Reading, _verify_facts
from app.execution.workflows import WORKFLOWS, BadValue, coerce, missing_fields
from app.integrations.sarvam import strict_schema


def reading(**kw):
    return Reading(**({"workflow": "quotation", "title": "Q", "summary": "", "facts": [], "items": [], "reply": ""} | kw))


def test_missing_price_becomes_a_question_and_invented_price_is_rejected():
    said = "Prepare a quotation for twenty office chairs"
    w = WORKFLOWS["quotation"]
    ledger, rejected = _verify_facts(w, reading(
        items=[Item(name="Office chair", quantity="20", unit_price="4500", evidence="twenty office chairs")],
        facts=[Fact(key="customer_name", value="Ravi Traders", evidence="Ravi Traders")],
    ), said, "Asia/Kolkata")
    assert ledger["items"]["value"] == [{"name": "Office chair", "quantity": "20", "unit_price": None}]
    assert "customer_name" not in ledger
    assert len(rejected) == 2
    assert {"customer_name", "items", "gst_rate"} <= {f.key for f in missing_fields(w, ledger)}


def test_steps_only_depend_on_earlier_steps():
    for w in WORKFLOWS.values():
        seen = set()
        for s in w.steps:
            assert set(s.depends_on) <= seen, (w.key, s.key)
            seen.add(s.key)


@pytest.mark.parametrize("value", ["abc", "-1", "99", "NaN"])
def test_bad_hours_are_refused(value):
    with pytest.raises(BadValue):
        coerce(WORKFLOWS["study_plan"].field("hours_per_day"), value)


def test_structured_output_schema_is_closed():
    schema = strict_schema(Reading)
    assert "$ref" not in str(schema) and schema["additionalProperties"] is False
    assert "title" in schema["properties"]
    assert set(schema["required"]) == set(schema["properties"])
