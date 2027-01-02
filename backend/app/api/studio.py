"""Voice notes in your own voice (Content Studio), web research (Managed Agents) and live talks (Voice Agents)."""

import hashlib
import io
import re
import uuid
import wave
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile
from pydantic import Field
from sqlalchemy import select

from ..ai.research import check, pages_read
from ..compliance import private_numbers
from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.security import AgreedUser, CurrentUser, Db, limiter
from ..execution.activity import record
from ..integrations.sarvam import CallContext, SarvamError, sarvam
from ..languages import DUBBED, LANGUAGES
from ..models import StudioJob, now
from .common import Body, dump, own

router = APIRouter(prefix="/api", tags=["studio"])
DAY = 86_400
MAX_SECONDS = 30
GIVE_UP = timedelta(minutes=15)


def job_out(j: StudioJob) -> dict:
    return dump(j, "id", "kind", "title", "status", "request", "result", "error", "created_at")


def _start(user_id: uuid.UUID, kind: str, title: str, request: dict, external_id: str) -> dict:
    with SessionLocal() as db:
        job = StudioJob(user_id=user_id, kind=kind, title=title[:200], request=request, external_id=external_id)
        db.add(job)
        record(db, user_id, f"{kind}_started", "Voice note sent to Content Studio" if kind == "voice_note"
               else "Research started")
        db.commit()
        return job_out(job)


# ---- voice notes ----------------------------------------------------------------------------------------


def _wav_seconds(data: bytes) -> float:
    """Dubbing is charged by the second, so the length is measured here and never taken from the browser."""
    try:
        with wave.open(io.BytesIO(data)) as w:
            if w.getframerate() > 48_000 or w.getcomptype() != "NONE":
                raise HTTPException(415, "This recording could not be read. Record it again.")
            bytes_per_second = w.getframerate() * w.getnchannels() * w.getsampwidth()
        return len(data) / bytes_per_second
    except (wave.Error, EOFError, ZeroDivisionError):
        raise HTTPException(415, "This recording could not be read. Record it again.") from None


@router.post("/studio/voice-notes", status_code=201)
def voice_note(user: AgreedUser, db: Db, file: Annotated[UploadFile, File()], targets: Annotated[str, Form()],
               language: Annotated[str, Form()] = "unknown", own_voice: Annotated[bool, Form()] = False):
    """Speak once. Content Studio says it again in other languages, in a copy of the same voice."""
    wanted = list(dict.fromkeys(t for t in targets.split(",") if t))
    if not own_voice:
        raise HTTPException(422, "Confirm that this is your own voice.")
    if not 1 <= len(wanted) <= 2 or not set(wanted) <= DUBBED:
        raise HTTPException(422, "Choose one or two of the languages shown.")
    if language in wanted:
        raise HTTPException(422, "Choose a language other than the one you spoke.")
    data = file.file.read(get_settings().max_upload_bytes + 1)
    if len(data) > get_settings().max_upload_bytes:
        raise HTTPException(413, "That recording is too long.")
    seconds = _wav_seconds(data)
    if seconds < 1.5:
        raise HTTPException(422, "Speak for at least two seconds.")
    if seconds > MAX_SECONDS:
        raise HTTPException(413, f"Voice notes can be up to {MAX_SECONDS} seconds.")
    user_id = user.id
    limiter.check(f"dub:{user_id}", get_settings().voice_notes_per_user_daily, DAY)
    limiter.check("dub:everyone", get_settings().voice_notes_total_daily, DAY)
    db.close()
    job_id = sarvam.dub_start(CallContext(user_id), data, language if language in DUBBED else None, wanted, seconds)
    return _start(user_id, "voice_note", f"Voice note, {seconds:.0f} seconds",
                  {"language": language, "targets": wanted, "seconds": round(seconds, 1)}, job_id)


def _words(srt: str) -> str:
    """Subtitles without their numbers and times."""
    lines = [x.strip() for x in srt.replace("\ufeff", "").splitlines()]
    return " ".join(x for x in lines if x and not x.isdigit() and "-->" not in x)


def _finish_voice_note(ctx: CallContext, external_id: str, request: dict) -> tuple[str, dict, str | None]:
    state, progress, problem = sarvam.dub_status(external_id)
    if state == "failed":
        return "failed", {}, problem or "Content Studio could not dub this recording."
    if state != "completed":
        return "running", {"progress": progress}, None
    files = sarvam.dub_files(external_id)
    wanted = {(t, kind) for t in request["targets"] for kind in ("audio", "srt")}
    settled = {k for k, f in files.items() if f["status"] in ("completed", "failed")}
    if not wanted <= settled:
        return "running", {"progress": 99}, None
    done = []
    for t in request["targets"]:
        if files[t, "audio"]["status"] == "completed":
            words = files[t, "srt"]["url"]
            done.append({"language": t, "text": _words(sarvam.download(words).decode("utf8", "replace")) if words else ""})
    if not done:
        return "failed", {}, "Content Studio could not make the audio."
    return "ready", {"notes": done}, None


# ---- research -------------------------------------------------------------------------------------------


class Question(Body):
    question: str = Field(min_length=8, max_length=500)
    language: Literal[tuple(LANGUAGES)] = "en-IN"


@router.post("/studio/research", status_code=201)
def research(body: Question, user: AgreedUser, db: Db):
    """An agent hosted by Sarvam searches the web. Every point it brings back has to be on the page it names."""
    user_id = user.id
    if found := private_numbers(body.question):
        raise HTTPException(422, f"Remove the {' and the '.join(found)} first. A web search does not need it.")
    limiter.check(f"research:{user_id}", 12, 3600)
    limiter.check("research:everyone", get_settings().research_total_daily, DAY)
    db.close()
    question = " ".join(body.question.split())
    turn = sarvam.research_start(CallContext(user_id), question)
    return _start(user_id, "research", question, {"question": question, "language": body.language}, turn)


def _finish_research(ctx: CallContext, external_id: str, request: dict) -> tuple[str, dict, str | None]:
    turn = sarvam.research_result(ctx, external_id)
    if turn is None:
        return "running", {}, None
    pages = pages_read(turn)
    points, dropped = check(turn.get("structuredOutput"), pages)
    sarvam.research_forget(external_id)
    language = request["language"]
    if language != "en-IN" and points:
        said = sarvam.translate_lines(ctx, [p["claim"] for p in points], language, "Translate research")
        points = [p | {"said": said[p["claim"]]} for p in points]
    return "ready", {"points": points, "dropped": dropped, "pages": len(pages)}, None


# ---- both -----------------------------------------------------------------------------------------------


@router.get("/studio")
def jobs(kind: Literal["voice_note", "research"], user: CurrentUser, db: Db):
    rows = db.scalars(select(StudioJob).where(StudioJob.user_id == user.id, StudioJob.kind == kind)
                      .order_by(StudioJob.created_at.desc()).limit(20))
    return [job_out(j) for j in rows]


@router.get("/studio/{jid}")
def job(jid: uuid.UUID, user: CurrentUser, db: Db):
    j = own(db, StudioJob, jid, user)
    if j.status != "running":
        return job_out(j)
    ctx, external_id, request, kind, late = CallContext(user.id), j.external_id, j.request, j.kind, \
        now() - j.created_at > GIVE_UP
    db.close()  # Sarvam can take seconds to answer, and other people need the connection
    try:
        status, result, error = (_finish_voice_note if kind == "voice_note" else _finish_research)(
            ctx, external_id, request)
    except SarvamError as exc:
        if exc.retryable and not late:
            status, result, error = "running", {}, None
        else:
            status, result, error = "failed", {}, exc.message
    if status == "running" and late:
        status, error = "failed", "This took too long. Try again."
    j = own(db, StudioJob, jid, user)
    if j.status == "running":
        j.status, j.result, j.error = status, result, error
        if status != "running":
            record(db, user.id, f"{kind}_{status}", {
                "voice_note": "Voice note ready" if status == "ready" else "Voice note failed",
                "research": "Research ready" if status == "ready" else "Research failed"}[kind],
                status="ok" if status == "ready" else "error")
        db.commit()
    return job_out(j)


@router.get("/studio/{jid}/audio/{code}")
def note_audio(jid: uuid.UUID, code: str, user: CurrentUser, db: Db):
    j = own(db, StudioJob, jid, user)
    if j.kind != "voice_note" or code not in [n["language"] for n in j.result.get("notes", [])]:
        raise HTTPException(404, "Not found.")
    external_id = j.external_id
    db.close()
    found = sarvam.dub_files(external_id).get((code, "audio"))
    if not found or not found["url"]:
        raise HTTPException(410, "Content Studio no longer has this audio. Record the note again.")
    name = re.sub(r"\W", "", LANGUAGES[code][0])
    return Response(sarvam.download(found["url"]), media_type="audio/wav", headers={
        "Content-Disposition": f'inline; filename="voice-note-{name}.wav"', "Cache-Control": "private, max-age=3600"})


@router.delete("/studio/{jid}", status_code=204)
def forget(jid: uuid.UUID, user: CurrentUser, db: Db):
    db.delete(own(db, StudioJob, jid, user))
    db.commit()


# ---- live talk ------------------------------------------------------------------------------------------


@router.post("/voice-agent/session")
def talk(user: AgreedUser, db: Db):
    """A signed address that works once. The browser talks to Sarvam with it and never sees the key."""
    limiter.check(f"talk:{user.id}", 6, 3600)
    limiter.check("talk:everyone", get_settings().voice_talks_total_daily, DAY)
    user_id = user.id
    db.close()
    # Sarvam gets a code for the caller, not who they are.
    caller = hashlib.sha256(f"caller|{user_id}".encode()).hexdigest()[:24]
    return {"url": sarvam.voice_session(CallContext(user_id), caller)}
