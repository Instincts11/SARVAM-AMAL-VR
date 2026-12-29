"""Renders one document model as PDF, Word, or Excel, in any supported Indian script.

Model: {title, subtitle, meta: [[k, v]], sections: [{heading, paragraphs, bullets, table: {columns, rows,
numeric}}], totals: [[k, v]], footer}
"""

import io
import re
from datetime import date
from html import escape
from pathlib import Path

from docx import Document
from docx.shared import Pt, RGBColor
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..core.config import BACKEND_DIR

FONTS = BACKEND_DIR / "assets" / "fonts"
INK, ACCENT, MUTED, PAPER = "#2A1513", "#B4500B", "#75605A", "#FBF3EA"
SCRIPTS = (
    (0x0900, 0x097F, "NotoSansDevanagari"), (0x0980, 0x09FF, "NotoSansBengali"),
    (0x0A00, 0x0A7F, "NotoSansGurmukhi"), (0x0A80, 0x0AFF, "NotoSansGujarati"),
    (0x0B00, 0x0B7F, "NotoSansOriya"), (0x0B80, 0x0BFF, "NotoSansTamil"),
    (0x0C00, 0x0C7F, "NotoSansTelugu"), (0x0C80, 0x0CFF, "NotoSansKannada"),
    (0x0D00, 0x0D7F, "NotoSansMalayalam"),
)
_registered = False


def _register() -> None:
    global _registered
    if _registered:
        return
    for path in sorted(Path(FONTS).glob("*.ttf")):
        # `shapable` turns on HarfBuzz, without which Indic conjuncts render incorrectly.
        pdfmetrics.registerFont(TTFont(path.stem, str(path), shapable=True))
    _registered = True


def _script(ch: str) -> str | None:
    if ch in "\u200c\u200d\u0964\u0965" or ch.isspace():
        return None  # joins whatever run it is in
    cp = ord(ch)
    return next((name for lo, hi, name in SCRIPTS if lo <= cp <= hi), "NotoSans")


def _markup(text: str, bold: bool = False) -> str:
    """Wrap each run of text in the font for its script."""
    runs: list[list[str]] = []
    for ch in str(text):
        name = _script(ch) or (runs[-1][0] if runs else "NotoSans")
        if runs and runs[-1][0] == name:
            runs[-1][1] += ch
        else:
            runs.append([name, ch])
    weight = "Bold" if bold else "Regular"
    return "".join(f'<font name="{n}-{weight}">{escape(t)}</font>' for n, t in runs).replace("\n", "<br/>")


def _style(size: float, colour: str = INK, **kw) -> ParagraphStyle:
    return ParagraphStyle(f"s{size}{colour}{sorted(kw.items())}", fontName="NotoSans-Regular", fontSize=size,
                          leading=size * 1.55, textColor=colors.HexColor(colour), shaping=1, **kw)


def render_pdf(doc: dict) -> bytes:
    _register()
    body, small, right = _style(10), _style(8.5, MUTED), _style(10, alignment=TA_RIGHT)

    def p(text, style=body, bold=False):
        return Paragraph(_markup(text, bold), style)

    width = A4[0] - 36 * mm
    story = [p(doc["title"], _style(21, INK, spaceAfter=2), True)]
    if doc.get("subtitle"):
        story.append(p(doc["subtitle"], _style(11, ACCENT)))
    story.append(Spacer(1, 5 * mm))
    if doc.get("meta"):
        t = Table([[p(k, small), p(v)] for k, v in doc["meta"]], colWidths=[width * 0.3, width * 0.7])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(PAPER)), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 4), ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ]))
        story += [t, Spacer(1, 5 * mm)]
    for s in doc.get("sections", []):
        block = []
        if s.get("heading"):
            block.append(p(s["heading"], _style(13, ACCENT, spaceBefore=6, spaceAfter=3), True))
        block += [p(x, _style(10, spaceAfter=5)) for x in s.get("paragraphs", [])]
        block += [p("•  " + x, _style(10, leftIndent=14, firstLineIndent=-9, spaceAfter=3))
                  for x in s.get("bullets", [])]
        story.append(KeepTogether(block[:3]))
        story += block[3:]
        if table := s.get("table"):
            numeric = set(table.get("numeric", []))
            head = _style(9, "#FFFFFF")
            rows = [[p(c, head, True) for c in table["columns"]]] + [
                [p(c, right if i in numeric else body) for i, c in enumerate(r)] for r in table["rows"]
            ]
            weights = table.get("widths") or [1] * len(table["columns"])
            t = Table(rows, colWidths=[width * w / sum(weights) for w in weights], repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(INK)), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 1), (-1, -1), 0.4, colors.HexColor("#DCC9BB")),
                ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]))
            story += [t, Spacer(1, 3 * mm)]
    if doc.get("totals"):
        last = len(doc["totals"]) - 1
        t = Table([[p(k, body, i == last), p(v, right, i == last)] for i, (k, v) in enumerate(doc["totals"])],
                  colWidths=[width * 0.3, width * 0.25], hAlign="RIGHT")
        t.setStyle(TableStyle([("LINEABOVE", (0, last), (-1, last), 1, colors.HexColor(ACCENT))]))
        story += [t, Spacer(1, 4 * mm)]
    if doc.get("footer"):
        story.append(p(doc["footer"], small))
    out = io.BytesIO()
    SimpleDocTemplate(out, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm,
                      bottomMargin=16 * mm, title=doc["title"], author="SAKSHAM").build(story)
    return out.getvalue()


def render_docx(doc: dict) -> bytes:
    d = Document()
    d.core_properties.author, d.core_properties.title = "SAKSHAM", doc["title"]
    d.styles["Normal"].font.size = Pt(11)
    d.add_heading(doc["title"], 0)
    if doc.get("subtitle"):
        d.add_paragraph(doc["subtitle"])
    for k, v in doc.get("meta", []):
        para = d.add_paragraph()
        para.add_run(f"{k}: ").bold = True
        para.add_run(str(v))
    for s in doc.get("sections", []):
        if s.get("heading"):
            for run in d.add_heading(s["heading"], 1).runs:
                run.font.color.rgb = RGBColor(0xB4, 0x50, 0x0B)
        for x in s.get("paragraphs", []):
            d.add_paragraph(x)
        for x in s.get("bullets", []):
            d.add_paragraph(x, style="List Bullet")
        if table := s.get("table"):
            t = d.add_table(rows=1, cols=len(table["columns"]), style="Table Grid")
            for cell, c in zip(t.rows[0].cells, table["columns"]):
                cell.text = c
            for r in table["rows"]:
                for cell, c in zip(t.add_row().cells, r):
                    cell.text = str(c)
    for k, v in doc.get("totals", []):
        d.add_paragraph(f"{k}: {v}")
    if doc.get("footer"):
        d.add_paragraph(doc["footer"])
    out = io.BytesIO()
    d.save(out)
    return out.getvalue()


def _safe(value):
    """A cell that starts with = + - @ would run as a formula when opened."""
    return "'" + value if isinstance(value, str) and value[:1] in "=+-@" else value


def _sheet(title: str, columns: list[str], widths: list[int]):
    wb = Workbook()
    ws = wb.active
    ws.title = re.sub(r"[\[\]:*?/\\]", " ", title)[:31] or "Sheet"
    ws.append([_safe(title)])
    ws["A1"].font = Font(size=16, bold=True, color=INK[1:])
    ws.append([])
    ws.append(columns)
    for i, w in enumerate(widths, 1):
        cell = ws.cell(3, i)
        cell.font, cell.fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor=INK[1:])
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "A4"
    return wb, ws


def _save(wb: Workbook) -> bytes:
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def render_priced_xlsx(title: str, labels: dict, totals: dict) -> bytes:
    """Totals are formulas, so the sheet recalculates when a price is edited."""
    wb, ws = _sheet(title, [labels["Item"], labels["Quantity"], labels["Unit price"], labels["Amount"]],
                    [40, 14, 18, 18])
    first = 4
    for i, line in enumerate(totals["lines"]):
        ws.append([_safe(line["name"]), float(line["quantity"]), float(line["unit_price"]),
                   f"=ROUND(B{first + i}*C{first + i},2)"])
    last = first + len(totals["lines"]) - 1
    r = last + 2
    rows = [
        (labels["Subtotal"], None, f"=SUM(D{first}:D{last})"),
        (labels["GST"], float(totals["gst_rate"]) / 100, f"=ROUND(D{r}*C{r + 1},2)"),
        (labels["Delivery"], None, float(totals["delivery"])),
        (labels["Grand total"], None, f"=D{r}+D{r + 1}+D{r + 2}"),
    ]
    for i, (label, rate, value) in enumerate(rows):
        ws.cell(r + i, 1, label).font = Font(bold=i == 3)
        if rate is not None:
            ws.cell(r + i, 3, rate).number_format = "0.##%"
        ws.cell(r + i, 4, value).font = Font(bold=i == 3)
    for row in ws.iter_rows(min_row=first, max_row=r + 3, min_col=3, max_col=4):
        for cell in row:
            if cell.number_format == "General":
                cell.number_format = "#,##0.00"
    return _save(wb)


def render_table_xlsx(title: str, columns: list[str], rows: list[list]) -> bytes:
    wb, ws = _sheet(title, columns, [18, 44, 14, 12][: len(columns)])
    for r in rows:
        ws.append([_safe(c) for c in r])
    for row in ws.iter_rows(min_row=4):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical="top")
            if isinstance(cell.value, date):
                cell.number_format = "ddd, d mmm yyyy"
    return _save(wb)
