import io

import pytest
from pypdf import PdfReader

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
    labels = {k: k for k in ("Item", "Quantity", "Unit price", "Amount", "Subtotal", "GST", "Delivery", "Grand total")}
    data = render_priced_xlsx("Q", labels, {"lines": [{"name": "=HYPERLINK(1)", "quantity": "2", "unit_price": "5"}],
                                            "gst_rate": "18", "delivery": "0"})
    ws = load_workbook(io.BytesIO(data)).active
    assert ws["A4"].value.startswith("'=") and ws["D4"].value == "=ROUND(B4*C4,2)"
