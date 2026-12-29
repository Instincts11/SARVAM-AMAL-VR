import threading
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.auth import purge_expired
from app.api.work import UI_STRINGS
from app.core.db import SessionLocal
from app.integrations.sarvam import CallContext, sarvam
from app.main import app
from app.models import ContactQuery


def test_register_login_logout_and_guest_upgrade(client):
    client.post("/api/tasks", json={"title": "Made as guest"})
    email = f"{uuid.uuid4().hex}@example.com"
    r = client.post("/api/auth/register", json={"email": email, "password": "long enough", "name": "Asha"})
    assert r.status_code == 201 and not r.json()["is_guest"]
    assert [t["title"] for t in client.get("/api/tasks").json()] == ["Made as guest"]
    client.post("/api/auth/logout")
    assert client.get("/api/me").status_code == 401
    assert client.post("/api/auth/login", json={"email": email, "password": "wrong password"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": email.upper(), "password": "long enough"}).status_code == 200
    assert client.get("/api/me").json()["name"] == "Asha"


@pytest.mark.parametrize("path", ["/me", "/tasks", "/conversations", "/executions", "/files", "/activity", "/sarvam"])
def test_private_routes_need_a_session(path, fake):
    with TestClient(app) as c:
        assert c.get("/api" + path).status_code == 401


def test_cross_site_writes_are_refused(client):
    assert client.post("/api/tasks", json={"title": "x"}, headers={"x-saksham": ""}).status_code == 403


def test_users_cannot_reach_each_other(client, other, wait):
    r = client.post("/api/instructions", json={"template": "reminder"}).json()
    wait(client, r["execution_id"], "needs_clarification")
    task = client.post("/api/tasks", json={"title": "Private"}).json()["id"]
    e, c = r["execution_id"], r["conversation_id"]
    for method, path in [("get", f"/executions/{e}"), ("get", f"/conversations/{c}"), ("delete", f"/conversations/{c}"),
                         ("post", f"/executions/{e}/cancel"), ("post", f"/executions/{e}/retry"),
                         ("get", f"/executions/{e}/events"), ("delete", f"/tasks/{task}")]:
        assert getattr(other, method)("/api" + path).status_code == 404, path
    assert other.patch(f"/api/tasks/{task}", json={"title": "Stolen"}).status_code == 404
    assert other.post("/api/tasks", json={"title": "x", "parent_id": task}).status_code == 404
    assert other.get("/api/tasks").json() == []


def test_automation_runs_once_per_occurrence_and_makes_a_real_report(client):
    from app.core.db import SessionLocal
    from app.models import Automation, now
    from app.workers.scheduler import run_automation, tick

    a = client.post("/api/automations", json={"name": "Daily report", "trigger": {"type": "daily", "time": "09:00"},
                                              "action": {"type": "activity_report"}}).json()
    assert a["enabled"] is False
    a = client.patch(f"/api/automations/{a['id']}", json={"enabled": True}).json()
    assert a["next_run_at"]
    with SessionLocal() as db:
        db.get(Automation, uuid.UUID(a["id"])).next_run_at = now() - timedelta(minutes=1)
        db.commit()
    tick()
    tick()
    a = client.get("/api/automations").json()[0]
    assert [r["status"] for r in a["runs"]] == ["done"]
    assert client.get(f"/api/files/{a['runs'][0]['file_id']}/download").content.startswith(b"%PDF")
    with SessionLocal() as db:
        row = db.get(Automation, uuid.UUID(a["id"]))
        assert run_automation(db, row, "same") is not None
        assert run_automation(db, row, "same") is None


def test_task_event_automation_does_not_loop(client):
    a = client.post("/api/automations", json={"name": "Follow up", "trigger": {"type": "task_done", "contains": "quote"},
                                              "action": {"type": "create_task", "title": "Call about the quote"}}).json()
    client.patch(f"/api/automations/{a['id']}", json={"enabled": True})
    t = client.post("/api/tasks", json={"title": "Send quote"}).json()
    client.patch(f"/api/tasks/{t['id']}", json={"status": "done"})
    made = [x for x in client.get("/api/tasks").json() if x["title"] == "Call about the quote"]
    assert len(made) == 1
    client.patch(f"/api/tasks/{made[0]['id']}", json={"status": "done"})
    assert len(client.get("/api/tasks").json()) == 2


def test_voice_and_upload_checks(client):
    ok = client.post("/api/voice/transcribe", files={"file": ("a.webm", b"x" * 900, "audio/webm;codecs=opus")})
    assert ok.json() == {"text": "ക്വട്ടേഷൻ വേണം", "language": "ml-IN", "confidence": 0.42}
    assert client.post("/api/voice/transcribe", files={"file": ("a.exe", b"x" * 900, "text/html")}).status_code == 415
    assert client.post("/api/uploads", files={"file": ("a.pdf", b"MZ not a pdf", "application/pdf")}).status_code == 415
    assert client.post("/api/voice/speak", json={"text": "hi", "language": "ml-IN"}).content == b"RIFF"


def test_deleting_the_account_removes_everything(client):
    client.post("/api/tasks", json={"title": "x"})
    uid = uuid.UUID(client.get("/api/me").json()["id"])
    assert client.delete("/api/me").status_code == 204
    assert client.get("/api/me").status_code == 401
    from sqlalchemy import func, select

    from app.core.db import SessionLocal
    from app.models import Task

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(Task).where(Task.user_id == uid)) == 0


def test_overview_counts_are_real(client):
    assert client.get("/api/overview").json()["counts"] == {"completed": 0, "active": 0, "overdue": 0, "awaiting": 0}
    client.post("/api/tasks", json={"title": "late", "due_at": "2020-01-01T10:00:00Z"})
    assert client.get("/api/overview").json()["counts"]["overdue"] == 1


def test_speaking_style_and_pace_reach_sarvam(client, fake):
    assert client.patch("/api/me", json={"speaking_style": "sarcastic"}).status_code == 422
    client.patch("/api/me", json={"speaking_style": "code-mixed", "voice_pace": 0.8})
    client.post("/api/voice/speak", json={"text": "hi", "language": "ml-IN"})
    assert fake.calls[-1][1]["pace"] == 0.8
    user = client.get("/api/me").json()["id"]
    sarvam.translate(CallContext(uuid.UUID(user)), "Style check", "ml-IN")
    assert fake.calls[-1][1]["mode"] == "code-mixed"
    sarvam.translate(CallContext(uuid.UUID(user)), "Style check", "ml-IN", formal=True)
    assert fake.calls[-1][1]["mode"] == "formal"


def test_same_translation_wanted_twice_at_once(fake):
    both = threading.Barrier(2, timeout=5)
    fake.translate = lambda text, target: (both.wait(), "ഒരേ വാക്യം")[1]
    with ThreadPoolExecutor(2) as pool:
        jobs = [pool.submit(sarvam.translate, CallContext(), "Same words", "ml-IN") for _ in range(2)]
        assert [j.result() for j in jobs] == ["ഒരേ വാക്യം"] * 2


def test_interface_is_translated_in_batches_sarvam_accepts(client, fake):
    fake.translate = lambda text, target: "\n".join(f"<{x}>" for x in text.split("\n"))
    out = client.get("/api/ui/ta-IN").json()
    assert out["Settings"] == "<Settings>" and len(out) == len(set(UI_STRINGS)) - 1  # "Quotation" stays
    sent = [body["input"] for path, body in fake.calls if path == "/translate"]
    assert 1 < len(sent) and max(map(len, sent)) <= 2000
    # Mayura joins lines together, which would leave the whole interface in English.
    assert {body["model"] for path, body in fake.calls if path == "/translate"} == {"sarvam-translate:v1"}


def test_interface_lines_that_come_back_merged_are_sent_again(client, fake):
    # Seen live in Tamil: one joined line used to leave its whole batch in English.
    fake.translate = lambda text, target: " ".join(f"<{x}>" for x in text.split("\n")) if "Sign out" in text and \
        "\n" in text else "\n".join(f"[{x}]" for x in text.split("\n"))
    out = client.get("/api/ui/te-IN").json()
    assert out["Home"] == "[Home]" and out["Sign out"] == "[Sign out]"
    fake.translate = lambda text, target: "\n".join(f"{x[:3]}." for x in text.split("\n"))
    assert client.get("/api/ui/kn-IN").json()["Settings"] == "Set"  # no full stop the English did not have
    assert out["Study plan"] == "[Exam study timetable]" and "Quotation" not in out


def test_a_visitor_can_send_a_question(fake):
    with TestClient(app, headers={"x-saksham": "1"}) as c:
        send = lambda message: c.post("/api/public/queries", json={"message": message})  # noqa: E731
        assert "email" in send("Does it work offline?").json()["detail"]
        assert send("   ").status_code == 422
        asked = "Does it work offline? I am asha.k@example.co.in."
        assert send(f"  {asked} ").json() == {"email": "asha.k@example.co.in"}
        with SessionLocal() as db:
            assert [(q.email, q.message) for q in db.scalars(select(ContactQuery))] == [("asha.k@example.co.in", asked)]
            db.scalar(select(ContactQuery)).created_at -= timedelta(days=91)
            db.commit()
            purge_expired(db)
            assert db.scalar(select(ContactQuery)) is None
        assert [send("asha@example.com again").status_code for _ in range(25)][-1] == 429
