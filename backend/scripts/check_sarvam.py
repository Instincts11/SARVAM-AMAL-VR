"""Check every Sarvam product with your real key. Uses a small amount of credit (a few rupees).

    cd backend
    python scripts/check_sarvam.py

It keeps nothing: results go to a temporary database that is deleted at the end.
"""

import io
import os
import sys
import tempfile
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).parents[1]))
_tmp = tempfile.TemporaryDirectory(prefix="saksham-check-", ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp.name, 'check.db').as_posix()}"

from pydantic import BaseModel  # noqa: E402
from reportlab.pdfgen.canvas import Canvas  # noqa: E402

from app.ai.understanding import understand  # noqa: E402
from app.core.db import Base, engine  # noqa: E402
from app.integrations.sarvam import CallContext, sarvam  # noqa: E402

CTX = CallContext()
SPOKEN = "എനിക്ക് ഇരുപത് ഓഫീസ് കസേരകളുടെ ക്വട്ടേഷൻ വേണം"  # "I need a quotation for twenty office chairs"


class Answer(BaseModel):
    capital: str


def reading() -> str:
    r = understand(CTX, SPOKEN, language="ml-IN", tz="Asia/Kolkata", profile="")
    assert r["workflow"] == "quotation", f"read it as {r['workflow']}"
    items = r["ledger"].get("items", {}).get("value", [])
    assert items and items[0]["quantity"] == "20", f"the 20 chairs were missed: {items}"
    assert all(not i["unit_price"] for i in items), f"a price was invented: {items}"
    return f"quotation, items={[(i['name'], i['quantity']) for i in items]}, no invented price"


def reviewer() -> str:
    return sarvam.structured(CTX, "Check", "Answer in JSON.", "What is the capital of Kerala?", Answer,
                             reviewer=True).capital


def prism() -> str:
    a = sarvam.decide(CTX, "Check", {"text": "Please send me a price for 20 chairs"},
                      {"kind": {"type": "choice", "instructions": "What does the person want?",
                                "criteria": {"quotation": "A price for goods", "study_plan": "A timetable"}}})["kind"]
    assert a["choice"] == "quotation", a
    return f"{a['choice']}, {a['confidence']:.0%} sure"


def translation() -> str:
    text = sarvam.translate(CTX, "What is the price of one chair?", "ml-IN")
    assert text != "What is the price of one chair?"
    return text


audio = b""


def speech() -> str:
    global audio
    audio = sarvam.speak(CTX, SPOKEN, "ml-IN")
    return f"{len(audio) // 1024} KB of audio"


def hearing() -> str:
    heard = sarvam.transcribe(CTX, audio, "audio/wav", "unknown")
    assert heard.language == "ml-IN", f"heard {heard.language}"
    return f"{heard.text} (language confidence {heard.confidence})"


def dictate() -> str:
    return sarvam.dictate(CTX, audio, "audio/wav", "ml-IN").text


def document() -> str:
    out = io.BytesIO()
    pdf = Canvas(out)
    pdf.drawString(72, 720, "Invoice 1042. Total payable: Rs 4,500")
    pdf.save()
    text = sarvam.read_document(CTX, "check.pdf", out.getvalue(), "application/pdf", "en-IN")
    assert "4,500" in text, text
    return text.strip()


CHECKS = [("Sarvam 105B", reading), ("Token Factory", reviewer), ("Sarvam Prism", prism),
          ("Mayura", translation), ("Bulbul", speech), ("Saaras", hearing), ("Dictate", dictate),
          ("Document AI", document)]


def main() -> int:
    if not sarvam.configured:
        print("SARVAM_API_KEY is empty. Copy .env.example to .env, add your key, then run this again.")
        return 2
    Base.metadata.create_all(engine)
    failed = 0
    for name, check in CHECKS:
        started = time.perf_counter()
        try:
            result, mark = check(), "ok  "
        except Exception as exc:
            result, mark, failed = f"{type(exc).__name__}: {exc}", "FAIL", failed + 1
        print(f"{mark} {name:14} {time.perf_counter() - started:5.1f}s  {result}")
    engine.dispose()
    print(f"\n{len(CHECKS) - failed} of {len(CHECKS)} Sarvam products answered correctly.")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
