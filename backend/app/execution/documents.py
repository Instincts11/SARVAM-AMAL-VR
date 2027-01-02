"""Renders one document model as PDF, Word, or Excel, in any supported Indian script.

Model: {title, subtitle, meta: [[k, v]], sections: [{heading, paragraphs, bullets, table: {columns, rows,
numeric}}], totals: [[k, v]], footer}
"""

import io
import re
from datetime import date
from html import escape
from pathlib import Path

import uharfbuzz
from docx import Document
from docx.oxml import OxmlElement
from docx.shared import Pt, RGBColor
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics, ttfonts
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Flowable, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..compliance import tidy_all
from ..core.config import BACKEND_DIR
from .calc import tax_lines

FONTS = BACKEND_DIR / "assets" / "fonts"
INK, ACCENT, MUTED, PAPER = "#10110E", "#475900", "#5F6257", "#F2F5E1"
SCRIPTS = (
    (0x0900, 0x097F, "NotoSansDevanagari"), (0x0980, 0x09FF, "NotoSansBengali"),
    (0x0A00, 0x0A7F, "NotoSansGurmukhi"), (0x0A80, 0x0AFF, "NotoSansGujarati"),
    (0x0B00, 0x0B7F, "NotoSansOriya"), (0x0B80, 0x0BFF, "NotoSansTamil"),
    (0x0C00, 0x0C7F, "NotoSansTelugu"), (0x0C80, 0x0CFF, "NotoSansKannada"),
    (0x0D00, 0x0D7F, "NotoSansMalayalam"), (0x0600, 0x06FF, "NotoSansArabic"), (0x0750, 0x077F, "NotoSansArabic"),
    (0x1C50, 0x1C7F, "NotoSansOlChiki"), (0xAAE0, 0xAAFF, "NotoSansMeeteiMayek"),
    (0xABC0, 0xABFF, "NotoSansMeeteiMayek"),
)
HB_SCRIPTS = {"NotoSansDevanagari": "Deva", "NotoSansBengali": "Beng", "NotoSansGurmukhi": "Guru",
              "NotoSansGujarati": "Gujr", "NotoSansOriya": "Orya", "NotoSansTamil": "Taml", "NotoSansTelugu": "Telu",
              "NotoSansKannada": "Knda", "NotoSansMalayalam": "Mlym", "NotoSansArabic": "Arab",
              "NotoSansOlChiki": "Olck", "NotoSansMeeteiMayek": "Mtei"}


class _Buffer(uharfbuzz.Buffer):
    def guess_segment_properties(self):
        """HarfBuzz goes by the first letter, so the Malayalam in "chair-ന്റെ" would never be joined up."""
        super().guess_segment_properties()
        for info in self.glyph_infos:  # still characters at this point
            if name := _script(chr(info.codepoint)):
                self.script = HB_SCRIPTS[name]
                return


class _Harfbuzz:
    Buffer = _Buffer

    def __getattr__(self, name):
        return getattr(uharfbuzz, name)


ttfonts.uharfbuzz = _Harfbuzz()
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
    cp = ord(ch)
    if cp in (0x0964, 0x0965):  # the danda is shared by most scripts
        return None
    return next((name for lo, hi, name in SCRIPTS if lo <= cp <= hi), None)


def _fonts(word: str) -> list[tuple[str, str]]:
    """One font for the whole word. Every script's font also has Latin letters, digits and punctuation, and the
    PDF library prints wrong glyphs, or fails, when the font changes in the middle of a shaped word."""
    runs: list[list[str]] = []
    for ch in word:
        name = _script(ch)
        if not runs:
            runs.append([name or "", ch])
        elif name is None or name == runs[-1][0] or not runs[-1][0]:
            runs[-1][0], runs[-1][1] = runs[-1][0] or name or "", runs[-1][1] + ch
        else:  # two Indian scripts in one word: rare, and only readable as two words
            runs.append([name, ch])
    out = []
    for n, t in runs:
        if n == "NotoSansArabic" and "₹" in t:  # the one sign that font does not have
            out += [("NotoSans" if part[0] == "₹" else n, part) for part in re.split(r"(₹[\d,.]*)", t) if part]
        else:
            out.append((n or "NotoSans", t))
    return out


def _markup(text: str, bold: bool = False) -> str:
    """Wrap each word in the font for its script."""
    weight = "Bold" if bold else "Regular"
    lines = []
    for line in str(text).split("\n"):
        lines.append(" ".join(f'<font name="{n}-{weight}">{escape(t)}</font>'
                              for word in line.split() for n, t in _fonts(word)))
    return "<br/>".join(lines)


def _right_to_left(text: str) -> bool:
    return any(_script(c) == "NotoSansArabic" for c in str(text))


class _Rtl(Flowable):
    """Urdu and Kashmiri. HarfBuzz joins the letters of a word, but the PDF library places words left to right.
    So lines are broken here, and the words of each line are put in reading order from the right. Figures and
    English words next to each other keep their own order."""

    def __init__(self, text: str, style: ParagraphStyle, bold: bool, lines: list[str] | None = None):
        super().__init__()
        self.text, self.style, self.bold, self.lines = str(text), style, bold, lines

    def getSpaceBefore(self):
        return self.style.spaceBefore

    def getSpaceAfter(self):
        return self.style.spaceAfter

    def _lines(self, width: float) -> list[str]:
        weight, size = "Bold" if self.bold else "Regular", self.style.fontSize

        def wide(word: str) -> float:
            return sum(pdfmetrics.stringWidth(t, f"{n}-{weight}", size) for n, t in _fonts(word))

        lines: list[list[str]] = []
        for paragraph in self.text.split("\n"):
            lines.append([])
            left = width
            for word in paragraph.split():
                need = wide(word) + size * 0.3
                if lines[-1] and need > left:
                    lines.append([])
                    left = width
                lines[-1].append(word)
                left -= need
        out = []
        for line in lines:
            runs: list[list[str]] = []
            for word in line:
                if runs and not _right_to_left(word) and not _right_to_left(runs[-1][-1]):
                    runs[-1].append(word)
                else:
                    runs.append([word])
            out.append(" ".join(w for run in reversed(runs) for w in run))
        return out

    def wrap(self, width, height):
        style = ParagraphStyle(self.style.name + "rtl", self.style, alignment=TA_RIGHT, spaceBefore=0, spaceAfter=0)
        self._broken = self.lines if self.lines is not None else self._lines(width)
        self._inside = Paragraph(_markup("\n".join(self._broken), self.bold), style)
        self.width, self.height = self._inside.wrap(width, height)
        return self.width, self.height

    def split(self, width, height):
        """A long paragraph continues on the next page."""
        self.wrap(width, height)
        fit = int(height // self.style.leading)
        if fit < 1 or len(self._broken) < 2:
            return []
        return [_Rtl("", self.style, self.bold, part) for part in (self._broken[:fit], self._broken[fit:]) if part]

    def draw(self):
        self._inside.drawOn(self.canv, 0, 0)


def _style(size: float, colour: str = INK, **kw) -> ParagraphStyle:
    return ParagraphStyle(f"s{size}{colour}{sorted(kw.items())}", fontName="NotoSans-Regular", fontSize=size,
                          leading=size * 1.55, textColor=colors.HexColor(colour), shaping=1, **kw)


def render_pdf(doc: dict) -> bytes:
    _register()
    doc = tidy_all(doc)
    body, small, right = _style(10), _style(8.5, MUTED), _style(10, alignment=TA_RIGHT)

    def p(text, style=body, bold=False):
        return _Rtl(text, style, bold) if _right_to_left(text) else Paragraph(_markup(text, bold), style)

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
        block += [p("• " + x, _style(10, leftIndent=14, firstLineIndent=-9, spaceAfter=3))
                  for x in s.get("bullets", [])]
        story.append(KeepTogether(block[:3]))
        story += block[3:]
        if table := s.get("table"):
            numeric = set(table.get("numeric", []))
            head = _style(9, "#FFFFFF")
            head_right = _style(9, "#FFFFFF", alignment=TA_RIGHT)
            rows = [[p(c, head_right if i in numeric else head, True) for i, c in enumerate(table["columns"])]] + [
                [p(c, right if i in numeric else body) for i, c in enumerate(r)] for r in table["rows"]
            ]
            weights = table.get("widths") or [1] * len(table["columns"])
            t = Table(rows, colWidths=[width * w / sum(weights) for w in weights], repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor(INK)), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LINEBELOW", (0, 1), (-1, -1), 0.4, colors.HexColor("#CDD0C0")),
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
    doc = tidy_all(doc)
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
                run.font.color.rgb = RGBColor(0x47, 0x59, 0x00)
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
    cells = [p for t in d.tables for row in t.rows for cell in row.cells for p in cell.paragraphs]
    for para in [*d.paragraphs, *cells]:
        if _right_to_left(para.text):  # tells Word to set the paragraph from the right
            para._p.get_or_add_pPr().append(OxmlElement("w:bidi"))
            for run in para.runs:
                if _right_to_left(run.text):
                    run._r.get_or_add_rPr().append(OxmlElement("w:rtl"))
    out = io.BytesIO()
    d.save(out)
    return out.getvalue()


def _safe(value):
    """A cell that starts with = + - @ would run as a formula when opened."""
    value = tidy_all(value)
    return "'" + value if isinstance(value, str) and value[:1] in "=+-@" else value


def _sheet(title: str, columns: list[str], widths: list[int]):
    title, columns = tidy_all(title), tidy_all(columns)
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
    ws.sheet_view.rightToLeft = _right_to_left(" ".join([title, *columns]))
    return wb, ws


def _save(wb: Workbook) -> bytes:
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def render_priced_xlsx(title: str, labels: dict, totals: dict) -> bytes:
    """Totals are formulas, so the sheet recalculates when a price is edited."""
    coded = any(line.get("hsn") for line in totals["lines"])
    wb, ws = _sheet(title, [labels["Item"], labels["Quantity"], labels["Unit price"], labels["Amount"],
                            *(["HSN/SAC"] if coded else [])], [40, 14, 18, 18, *([12] if coded else [])])
    first = 4
    for i, line in enumerate(totals["lines"]):
        ws.append([_safe(line["name"]), float(line["quantity"]), float(line["unit_price"]),
                   f"=ROUND(B{first + i}*C{first + i},2)", *([line.get("hsn", "")] if coded else [])])
    last = first + len(totals["lines"]) - 1
    r = last + 2
    # Delivery comes second, so that the tax formulas can include it when it is taxed.
    base = f"(D{r}+D{r + 1})" if totals.get("tax_delivery") else f"D{r}"
    taxes = [(name, float(rate) / 100) for name, rate, _ in tax_lines({"gst": "0", **totals})]
    end = r + 2 + len(taxes)
    rows = [
        (labels["Total before GST"], None, f"=SUM(D{first}:D{last})"),
        (labels["Delivery"], None, float(totals["delivery"])),
        *((labels.get(name, name), rate, f"=ROUND({base}*C{r + 2 + i},2)") for i, (name, rate) in enumerate(taxes)),
        (labels["Grand total"], None, f"=SUM(D{r}:D{end - 1})"),
    ]
    for i, (label, rate, value) in enumerate(rows):
        ws.cell(r + i, 1, label).font = Font(bold=i == len(rows) - 1)
        if rate is not None:
            ws.cell(r + i, 3, rate).number_format = "0.##%"
        ws.cell(r + i, 4, value).font = Font(bold=i == len(rows) - 1)
    for row in ws.iter_rows(min_row=first, max_row=end, min_col=3, max_col=4):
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
