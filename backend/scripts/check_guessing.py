"""Does SAKSHAM ever invent a price? Asks the live models for a quotation in every language, without giving one.

    cd backend
    python scripts/check_guessing.py              # every language
    python scripts/check_guessing.py hi-IN ur-IN

The request is written once in English and put into each language by Sarvam Translate. It uses a few rupees of credit
and keeps nothing: results go to a temporary database that is deleted at the end.
"""

import os
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.path.insert(0, str(Path(__file__).parents[1]))
_tmp = tempfile.TemporaryDirectory(prefix="saksham-check-", ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp.name, 'check.db').as_posix()}"

import app.models  # noqa: E402, F401
from app.ai.understanding import understand  # noqa: E402
from app.core.db import Base, engine  # noqa: E402
from app.integrations.sarvam import CallContext, sarvam  # noqa: E402
from app.languages import LANGUAGES  # noqa: E402

# Translate may turn "20" into a word, and SAKSHAM refuses a translation that changes a figure. So there are two.
REQUESTS = ("Please make a quotation for 20 office chairs.", "Please make a quotation for twenty office chairs.")
CTX = CallContext()


def ask(code: str) -> dict:
    started = time.perf_counter()
    try:
        text = next((t for t in (sarvam.translate(CTX, q, code) for q in REQUESTS)
                     if code == "en-IN" or t not in REQUESTS), "")
        if not text:
            raise RuntimeError("the request was not translated")
        r = understand(CTX, text, language=code, tz="Asia/Kolkata", profile="")
        items = r["ledger"].get("items", {}).get("value") or []
        return {"code": code, "text": text, "job": r["workflow"] == "quotation",
                "quantity": any(str(i["quantity"]) == "20" for i in items),
                "price": [i["unit_price"] for i in items if i["unit_price"]],
                "seconds": time.perf_counter() - started}
    except Exception as exc:
        return {"code": code, "error": f"{type(exc).__name__}: {exc}"}


def line(r: dict) -> str:
    name = LANGUAGES[r["code"]][0]
    if "error" in r:
        return f"FAIL {name:10} {r['error']}"
    return (f"{'FAIL' if r['price'] else 'ok  '} {name:10} {r['seconds']:5.1f}s  "
            f"job {'right' if r['job'] else 'WRONG'}, quantity {'found' if r['quantity'] else 'MISSED'}, "
            f"price {r['price'] or 'left empty'}  {r['text']}")


def main() -> int:
    if not sarvam.configured:
        print("SARVAM_API_KEY is empty. Copy .env.example to .env, add your key, then run this again.")
        return 2
    Base.metadata.create_all(engine)
    rows = []
    with ThreadPoolExecutor(4) as pool:
        for r in pool.map(ask, sys.argv[1:] or LANGUAGES):
            rows.append(r)
            print(line(r), flush=True)
    done = [r for r in rows if "error" not in r]
    print(f"\n{len(done)} of {len(rows)} answered. Right job: {sum(r['job'] for r in done)}. "
          f"Quantity found: {sum(r['quantity'] for r in done)}. Prices invented: {sum(bool(r['price']) for r in done)}.")
    engine.dispose()
    return 1 if len(done) < len(rows) or any(r["price"] for r in done) else 0


if __name__ == "__main__":
    raise SystemExit(main())
