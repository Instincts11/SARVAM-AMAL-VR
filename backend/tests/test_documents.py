import io

import pytest
from pypdf import PdfReader

from app.execution import documents
from app.execution.documents import render_docx, render_pdf, render_priced_xlsx
from app.languages import LANGUAGES


@pytest.mark.parametrize("code", LANGUAGES)
def test_pdf_renders_in_every_language(code):
    doc = {"title": LANGUAGES[code][1], "meta": [["Customer", "Ravi"]],
           "sections": [{"heading": LANGUAGES[code][1], "paragraphs": ["Total ₹1,06,200.00"], "bullets": []}]}
    reader = PdfReader(io.BytesIO(render_pdf(doc)))
    assert len(reader.pages) == 1
    assert "1,06,200.00" in reader.pages[0].extract_text()


def test_word_and_excel_open():
    from docx import Document
    from openpyxl import load_workbook

    assert Document(io.BytesIO(render_docx({"title": "A", "sections": []}))).paragraphs[0].text == "A"
    labels = {k: k for k in ("Item", "Quantity", "Unit price", "Amount", "Total before GST", "GST", "Delivery", "Grand total")}
    data = render_priced_xlsx("Q", labels, {"lines": [{"name": "=HYPERLINK(1)", "quantity": "2", "unit_price": "5"}],
                                            "gst_rate": "18", "delivery": "0"})
    ws = load_workbook(io.BytesIO(data)).active
    assert ws["A4"].value.startswith("'=") and ws["D4"].value == "=ROUND(B4*C4,2)"


def test_words_that_mix_scripts_keep_one_font():
    """Mayura writes "chair-ന്റെ". Changing font inside a word printed wrong glyphs or broke the PDF."""
    for text, font in (("chair-ന്റെ", "NotoSansMalayalam"), ("मेज़,", "NotoSansDevanagari"), ("(GST-सहित)।", "NotoSansDevanagari"),
                       ("₹2,500.00", "NotoSans")):
        assert documents._fonts(text) == [(font, text)]
    lines = ["ഒരു chair-ന്റെ price എന്താണ്, പറയൂ. (ഫിസിക്സ്: 38 h) 20ന് വരും!", "हर item की price? “हाँ” 2:30 बजे (GST-सहित) ₹500/- तक।",
             "ராஜா, website-க்கு 25,000 ரூபாய்.", "ఆర్డర్, WhatsApp-లో పంపండి.", "ಸರಿ, ok-ಆಗಿದೆ.", "ঠিক, app-এ আছে।", "ਠੀਕ, app-ਵਿੱਚ।",
             "બરાબર, app-માં.", "ଠିକ୍, app-ରେ।"]
    pdf = documents.render_pdf({"title": lines[0], "sections": [{"heading": lines[1], "paragraphs": lines, "bullets": lines}]})
    assert pdf[:4] == b"%PDF"


@pytest.mark.parametrize("path", sorted(documents.FONTS.glob("*.ttf")), ids=lambda p: p.stem)
def test_every_font_can_print_a_price(path):
    """A font without digits prints an empty box where the price should be, and nothing else would notice."""
    from reportlab.pdfbase.ttfonts import TTFontFile

    known = TTFontFile(str(path)).charToGlyph
    missing = [c for c in "₹0123456789,.:%()/-•" if ord(c) not in known]
    assert missing == (["₹"] if "Arabic" in path.stem else [])


def test_the_rupee_sign_is_never_printed_in_a_font_without_it():
    assert documents._fonts("₹1,250روپے") == [("NotoSans", "₹1,250"), ("NotoSansArabic", "روپے")]
