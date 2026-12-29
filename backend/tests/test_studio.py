"""Content Studio, Managed Agents and Voice Agents, plus the twelve languages that Bulbul does not speak."""

import io
import wave

import pytest

from app.ai.research import check
from app.api.workspace import detect_language
from app.core.config import get_settings
from app.execution.documents import _Rtl, _style, render_docx, render_pdf
from app.languages import DUBBED, LANGUAGES, VOICED


def recording(seconds: float) -> bytes:
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16_000)
        w.writeframes(b"\0\0" * int(16_000 * seconds))
    return out.getvalue()


def send(client, seconds=4.0, **form):
    return client.post("/api/studio/voice-notes", files={"file": ("n.wav", recording(seconds), "audio/wav")},
                       data={"targets": "ta-IN,od-IN", "language": "en-IN", "own_voice": "true"} | form)


# ---- voice notes ----------------------------------------------------------------------------------------


def test_a_voice_note_comes_back_in_two_languages(client, other, fake):
    note = send(client).json()
    assert note["status"] == "running" and note["request"]["seconds"] == 4.0
    created = next(b for p, b in fake.calls if p == "/dubbing/jobs")
    assert created["target_langs"] == ["ta-IN", "or-IN"] and created["voice_cloning"] is True

    fake.dub_state = "in_progress"
    assert client.get(f"/api/studio/{note['id']}").json()["result"] == {"progress": 40}
    fake.dub_state = "completed"
    done = client.get(f"/api/studio/{note['id']}").json()
    assert done["status"] == "ready"
    assert done["result"]["notes"] == [{"language": c, "text": "vanakkam Ravi"} for c in ("ta-IN", "od-IN")]
    audio = client.get(f"/api/studio/{note['id']}/audio/od-IN")
    assert audio.status_code == 200 and audio.content.startswith(b"RIFF")

    assert other.get(f"/api/studio/{note['id']}").status_code == 404
    assert other.get(f"/api/studio/{note['id']}/audio/od-IN").status_code == 404
    used = client.get("/api/sarvam").json()
    assert {p["product"]: p["ok"] for p in used["products"]} == {"Content Studio": 1}
    assert round(used["cost_inr"], 1) == 5.3  # 4 seconds, two languages, 40 rupees a minute


@pytest.mark.parametrize("change,status", [
    ({"own_voice": "false"}, 422), ({"targets": ""}, 422), ({"targets": "ur-IN"}, 422), ({"targets": "en-IN"}, 422),
    ({"targets": "ta-IN,hi-IN,ml-IN"}, 422), ({"seconds": 31}, 413), ({"seconds": 0.5}, 422)])
def test_a_wrong_voice_note_costs_nothing(client, fake, change, status):
    assert send(client, **change).status_code == status
    assert fake.calls == []


def test_a_file_that_is_not_a_recording_is_refused(client, fake):
    r = client.post("/api/studio/voice-notes", files={"file": ("n.wav", b"x" * 900, "audio/wav")},
                    data={"targets": "ta-IN", "own_voice": "true"})
    assert r.status_code == 415 and fake.calls == []


def test_voice_notes_have_a_daily_limit(client):
    assert [send(client).status_code for _ in range(4)] == [201, 201, 201, 429]


def test_a_failed_dub_is_reported(client, fake):
    note = send(client).json()
    fake.dub_state = "failed"
    assert client.get(f"/api/studio/{note['id']}").json()["status"] == "failed"


# ---- research -------------------------------------------------------------------------------------------


def ask(client, language="en-IN"):
    r = client.post("/api/studio/research", json={"question": "Is there a fee for Udyam registration?", "language": language})
    assert r.status_code == 201, r.text
    return client.get(f"/api/studio/{r.json()['id']}").json()


def test_research_keeps_only_what_the_page_says(client, fake):
    good = fake.points[0]
    fake.points = [good,
                   {**good, "claim": "Registration costs ₹500."},                             # a figure nobody wrote
                   {**good, "quote": "Registration must be renewed every single year"},       # words not on the page
                   {**good, "url": "https://made-up.example/"}]                               # a page it never read
    done = ask(client)
    assert done["status"] == "ready"
    assert [p["claim"] for p in done["result"]["points"]] == ["Udyam registration has no fee."]
    assert done["result"]["dropped"] == 3 and done["result"]["pages"] == 1
    assert ("/v1/conversations/session-1", {}) in fake.calls  # deleted at Sarvam once it is saved here


def test_research_is_translated_and_the_agent_is_made_once(client, fake):
    fake.translate = lambda text, target: f"[{target}] {text}"
    assert ask(client, "ur-IN")["result"]["points"][0]["said"].startswith("[ur-IN]")
    ask(client)
    assert len(fake.agents) == 1
    assert [b["model"] for p, b in fake.calls if p == "/translate"] == ["sarvam-translate:v1"]


def test_research_waits_and_can_fail(client, fake):
    fake.agent_state = "in_progress"
    waiting = ask(client)
    assert waiting["status"] == "running"
    fake.agent_state = "failed"
    assert client.get(f"/api/studio/{waiting['id']}").json()["status"] == "failed"


def test_an_empty_answer_is_not_an_error():
    assert check(None, {}) == ([], 0)


def test_jobs_are_listed_exported_and_deleted(client, other):
    done = ask(client)
    assert [j["id"] for j in client.get("/api/studio?kind=research").json()] == [done["id"]]
    assert other.get("/api/studio?kind=research").json() == []
    assert other.delete(f"/api/studio/{done['id']}").status_code == 404
    assert client.delete(f"/api/studio/{done['id']}").status_code == 204
    assert client.get("/api/studio?kind=research").json() == []


# ---- live talk ------------------------------------------------------------------------------------------


def test_live_talk_is_off_until_it_is_set_up(client):
    assert client.get("/api/me").json()["voice_agent"] is False
    assert client.post("/api/voice-agent/session").status_code == 503


def test_live_talk_gives_a_signed_address_without_the_key(client, monkeypatch):
    for k, v in {"api_key": "voice-key", "org_id": "o", "workspace_id": "w", "app_id": "a"}.items():
        monkeypatch.setattr(get_settings(), f"sarvam_voice_{k}", v)
    me = client.get("/api/me").json()
    url = client.post("/api/voice-agent/session").json()["url"]
    assert me["voice_agent"] is True and url.startswith("wss://talk.example/ws?token=signed")
    assert "voice-key" not in url and str(me.get("id", "voice-key")) not in url


# ---- languages ------------------------------------------------------------------------------------------


def test_all_scheduled_languages_and_english():
    assert len(LANGUAGES) == 23 and len(VOICED) == 11 and DUBBED - VOICED == {"as-IN"}


@pytest.mark.parametrize("text,default,code", [
    ("مجھے کوٹیشن چاہیے", "en-IN", "ur-IN"), ("مجھے کوٹیشن چاہیے", "ks-IN", "ks-IN"),
    ("ᱜᱟᱦᱟᱠᱟᱜ ᱧᱩᱛᱩᱢ", "en-IN", "sat-IN"), ("ꯀꯁꯇꯃꯔꯒꯤ ꯃꯃꯤꯡ", "en-IN", "mni-IN"),
    ("গ্ৰাহকৰ নাম", "en-IN", "as-IN"), ("গ্রাহকের নাম", "en-IN", "bn-IN"),
    ("ग्राहकको नाम", "ne-IN", "ne-IN"), ("मराठी", "mr-IN", "mr-IN"), ("ग्राहक", "ta-IN", "hi-IN")])
def test_script_detection(text, default, code):
    assert detect_language(text, default) == code


def test_a_language_without_a_voice_says_so(client, fake):
    r = client.post("/api/voice/speak", json={"text": "سلام", "language": "ur-IN"})
    assert r.status_code == 422 and "Urdu" in r.json()["detail"]
    assert fake.calls == []


def test_urdu_reads_from_the_right():
    render_pdf({"title": "x"})  # registers the fonts
    line = _Rtl("کل رقم 1,250 rupees ہے", _style(10), False)._lines(400)[0]
    assert line.split() == ["ہے", "1,250", "rupees", "رقم", "کل"]
    assert len(_Rtl("رقم " * 60, _style(10), False)._lines(200)) > 3
    assert render_docx({"title": "کل رقم", "totals": [["کل", "₹1,250"]]})
