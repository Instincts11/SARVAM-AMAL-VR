"""Runs the six kinds of work in the Solutions menu against the real Sarvam API, and checks each result.

Uses a throwaway database and invented names. It costs a few rupees of credit. From `backend`:
    .venv/Scripts/python scripts/check_solutions.py            (all)
    .venv/Scripts/python scripts/check_solutions.py Message    (one or more, by name)
"""

import os
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path

os.environ |= {"DATABASE_URL": f"sqlite:///{Path(tempfile.mkdtemp(prefix='saksham-live-'), 'live.db').as_posix()}",
               "ENVIRONMENT": "development", "RUN_SCHEDULER": "false"}
sys.path.insert(0, str(Path(__file__).parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

from app.core.db import Base, engine  # noqa: E402
from app.execution.documents import render_pdf  # noqa: E402
from app.main import app  # noqa: E402

SOON = (date.today() + timedelta(days=25)).isoformat()


def wait(c, eid, *until, seconds=170):
    end = time.time() + seconds
    while time.time() < end:
        ex = c.get(f"/api/executions/{eid}").json()
        if ex["status"] in until:
            return ex
        time.sleep(0.5)
    raise AssertionError(f"still {ex['status']}")


def work(text, expect, answers, holds=(), lacks=(), upload=None):
    """Ask, answer only what is asked, approve, and look for words in the finished document."""
    def run(c):
        body = {"text": text}
        if upload:
            up = c.post("/api/uploads", files={"file": upload}).json()
            while up["status"] == "processing":
                time.sleep(1)
                up = c.get(f"/api/uploads/{up['id']}").json()
            assert up["status"] == "ready", up["error"]
            body["upload_id"] = up["id"]
        ex = wait(c, c.post("/api/instructions", json=body).json()["execution_id"],
                  "needs_clarification", "awaiting_approval", "failed", "completed")
        assert ex["workflow"] == expect, f"read as {ex['workflow']}"
        asked = [q["key"] for q in ex["questions"] if q["required"]]
        if asked:
            r = c.post(f"/api/executions/{ex['id']}/answers", json={"values": {k: answers[k] for k in asked}})
            assert r.status_code == 200, r.text
            ex = r.json()
        assert ex["status"] == "awaiting_approval", ex["error_message"]
        must = [x["key"] for x in ex["compliance"] if x["level"] == "must"]
        r = c.post(f"/api/executions/{ex['id']}/approve", json={"accept": must})
        assert r.status_code == 202, r.text
        ex = wait(c, ex["id"], "completed", "failed")
        tries = 0
        while ex["status"] == "failed" and tries < 2:  # Sarvam was busy: press "Try again", as a person would
            tries += 1
            time.sleep(15)
            c.post(f"/api/executions/{ex['id']}/retry")
            ex = wait(c, ex["id"], "completed", "failed")
        assert ex["status"] == "completed", ex["error_message"]
        said = str(ex["result"]["document"])
        assert all(w in said for w in holds), f"missing from {said[:600]}"
        assert not any(w in said for w in lacks), said[:600]
        v = ex["verification"]
        assert v["passed"] == v["total"]
        return f"asked for {', '.join(asked) or 'nothing'}; {v['passed']}/{v['total']} checks; {len(ex['files'])} files; {tries} retries; " \
               f"{ex['result']['tasks']} tasks; warnings accepted: {', '.join(must) or 'none'}; Prism {v['judgement']}"
    return run


def automation(c):
    a = c.post("/api/automations", json={"name": "Friday report", "trigger": {"type": "weekly", "time": "18:00", "weekday": 4},
                                         "action": {"type": "activity_report"}}).json()
    a = c.post(f"/api/automations/{a['id']}/run").json()
    assert a["runs"][0]["status"] == "done"
    assert c.get(f"/api/files/{a['runs'][0]['file_id']}/download").content[:4] == b"%PDF"
    return a["runs"][0]["summary"]


NOTICE = render_pdf({"title": "Supply notice", "sections": [{"heading": "Delivery", "bullets": [], "paragraphs": [
    "Example Traders will deliver 40 office chairs to the Kollam branch on 15 March 2027.",
    "The warehouse is closed on Sundays. Contact the store manager before unloading."]}]})
CASES = {
    "Quotation": work("Make a quotation for twenty office chairs", "quotation",
                      {"customer_name": "Example Traders", "gst_rate": "18",
                       "items": [{"name": "Office chair", "quantity": "20", "unit_price": "4500"}]}, ["1,06,200.00"]),
    "Invoice in Hindi": work("एक्सम्पल ट्रेडर्स के लिए इनवॉइस बनाओ, नंबर A-17, 3 टेबल, 2000 रुपये हर एक, GST नहीं है", "invoice",
                             {"customer_name": "Example Traders", "invoice_number": "A-17", "gst_rate": "0",
                              "items": [{"name": "Table", "quantity": "3", "unit_price": "2000"}]}, ["6,000.00", "A-17"]),
    "Minutes": work("Summarise my meeting notes and list the follow-ups: We met about the shop opening. Asha will print the "
                    "posters. Ravi will call the electrician on 20 January. We decided to open on a Sunday.", "meeting_summary",
                    {"notes": "Asha will print the posters."}, ["Asha", "Ravi"]),
    "Study plan": work("Create a realistic study schedule for my exams", "study_plan",
                       {"goal": "Class exams", "subjects": "Physics, Chemistry, Maths", "target_date": SOON, "hours_per_day": "3"},
                       ["Physics", "Chemistry", "Maths"]),
    "Document from a PDF": work("Write a short report from the attached document", "document",
                                {"title": "Chair delivery", "content": "MUST NOT BE ASKED"}, ["40", "Kollam"],
                                ["MUST NOT BE ASKED"], ("notice.pdf", NOTICE, "application/pdf")),
    "Message": work("Draft a follow-up message to a customer", "message_draft",
                    {"recipient": "Asha", "purpose": "Ask whether the sample chair she took last week was comfortable"}, ["Asha"], ["SAKSHAM"]),
    "Reminder": work("Remind me to call the supplier tomorrow at ten in the morning", "reminder", {}) ,
    "Automation": automation,
}


def main() -> int:
    Base.metadata.create_all(engine)
    bad = 0

    def one(name):
        began = time.time()
        with TestClient(app, headers={"x-saksham": "1"}) as c:
            c.post("/api/auth/guest", json={"agreed": True})
            try:
                return name, True, CASES[name](c), time.time() - began
            except Exception as exc:  # report every case, not only the first failure
                return name, False, f"{type(exc).__name__}: {exc}", time.time() - began
    with ThreadPoolExecutor(3) as pool:
        for name, ok, note, took in pool.map(one, sys.argv[1:] or CASES):
            bad += not ok
            print(f"{'PASS' if ok else 'FAIL'}  {name} ({took:.0f} s): {note}", flush=True)
    return bad


if __name__ == "__main__":
    sys.exit(main())
