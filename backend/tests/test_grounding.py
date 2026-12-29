"""The no-AI core: a fact is kept only if the user's own words prove it."""

from app.ai.grounding import (
    evidence_found, number_proven, numbers_in, redact_numbers, spoken_numbers, unsupported_numbers,
)


def test_quote_must_come_from_the_user():
    said = "Prepare a quotation for twenty office chairs for Ravi Traders"
    assert evidence_found("Ravi Traders", said)
    assert not evidence_found("Mohan Stores", said)
    assert not evidence_found("", said)


def test_short_evidence_does_not_match_inside_other_words():
    assert not evidence_found("5", "Invoice for 250 pens")


def test_malayalam_evidence_with_attached_suffix():
    assert evidence_found("രവി", "രവി ട്രേഡേഴ്സിന് ക്വട്ടേഷൻ വേണം")
    assert evidence_found("ട്രേഡേഴ്സ", "രവി ട്രേഡേഴ്സിന് ക്വട്ടേഷൻ വേണം")


def test_number_words_and_indian_scales():
    assert number_proven(20, "twenty office chairs")
    assert number_proven(25, "twenty five chairs")
    assert "200000" in spoken_numbers("about 2 lakh rupees")
    assert not number_proven(4500, "twenty office chairs")


def test_indic_digits_equal_ascii_digits():
    assert numbers_in("₹१,२००") == ["1200"]


def test_invented_figures_are_caught_and_redacted():
    draft = "1. We will deliver in 6 weeks for ₹45,000 with a 20% discount."
    bad = unsupported_numbers(draft, {"6", "45000"})
    assert bad == ["20"]
    assert "[to confirm]%" in redact_numbers(draft, bad)
    assert "45,000" in redact_numbers(draft, bad)
