"""Conversations, executions, voice, uploads and live progress."""

import asyncio
import codecs
import json
import re
import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, File, Form, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import or_, select, update

from ..ai.understanding import known_language
from ..compliance import hide_numbers, private_numbers, tidy
from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.security import AgreedUser, CurrentUser, Db, limiter
from ..execution import engine
from ..execution.activity import record
from ..execution.receipt import receipt
from ..execution.workflows import WORKFLOWS
from ..integrations.sarvam import CallContext, SarvamError, sarvam
from ..models import ActivityLog, Conversation, Execution, GeneratedFile, IntegrationEvent, Message, Upload, now
from .common import Body, dump, execution_brief, execution_out, file_out, own

router = APIRouter(prefix="/api", tags=["workspace"])

SCRIPT_LANGUAGE = ((0x0D00, "ml-IN"), (0x0C80, "kn-IN"), (0x0C00, "te-IN"), (0x0B80, "ta-IN"), (0x0B00, "od-IN"),
                   (0x0A80, "gu-IN"), (0x0A00, "pa-IN"), (0x0980, "bn-IN"), (0x0900, "hi-IN"),
                   (0x0600, "ur-IN"), (0x0680, "ur-IN"), (0x1C50, "sat-IN"), (0xABC0, "mni-IN"))
# Languages that share a script with the one named above.
SAME_SCRIPT = {"hi-IN": {"mr-IN", "ne-IN", "kok-IN", "mai-IN", "doi-IN", "brx-IN", "sa-IN", "sd-IN"},
               "bn-IN": {"as-IN"}, "ur-IN": {"ks-IN"}}


def detect_language(text: str, default: str) -> str:
    """The script identifies most Indian languages. Where several share one, prefer the user's setting."""
    counts: dict[str, int] = {}
    for ch in text:
        for start, code in SCRIPT_LANGUAGE:
            if start <= ord(ch) < start + 0x80:
                counts[code] = counts.get(code, 0) + 1
    if not counts:
        return default
    best = max(counts, key=counts.get)
    if best == "bn-IN" and re.search("[ৰৱ]", text):  # letters that only Assamese uses
        return "as-IN"
    return default if default in SAME_SCRIPT.get(best, ()) else best


def message_out(m: Message) -> dict:
    return dump(m, "id", "role", "content", "original_language", "meta", "created_at")


@router.get("/conversations")
def conversations(user: CurrentUser, db: Db, q: str = ""):
    query = select(Conversation).where(Conversation.user_id == user.id)
    if q.strip():
        term = "%" + q.strip().replace("%", r"\%").replace("_", r"\_") + "%"
        query = query.where(or_(Conversation.title.ilike(term, escape="\\"), Conversation.id.in_(
            select(Message.conversation_id).where(Message.content.ilike(term, escape="\\")))))
    rows = db.scalars(query.order_by(Conversation.updated_at.desc()).limit(60))
    return [dump(c, "id", "title", "language", "saved", "updated_at") for c in rows]


@router.get("/conversations/{cid}")
def conversation(cid: uuid.UUID, user: CurrentUser, db: Db):
    c = own(db, Conversation, cid, user)
    # Executions first. A task that finishes between the two reads then looks busy for one more refresh, and never
    # looks settled without its message.
    executions = db.scalars(select(Execution).where(Execution.conversation_id == cid).order_by(Execution.created_at)).all()
    messages = db.scalars(select(Message).where(Message.conversation_id == cid).order_by(Message.created_at)).all()
    return dump(c, "id", "title", "language", "saved", "updated_at") | {
        "messages": [message_out(m) for m in messages], "executions": [execution_out(db, e) for e in executions]}


class ConversationUpdate(Body):
    title: str | None = Field(None, min_length=1, max_length=200)
    saved: bool | None = None


@router.patch("/conversations/{cid}")
def update_conversation(cid: uuid.UUID, body: ConversationUpdate, user: CurrentUser, db: Db):
    c = own(db, Conversation, cid, user)
    for k, v in body.model_dump(exclude_none=True).items():
        setattr(c, k, v)
    db.commit()
    return dump(c, "id", "title", "language", "saved", "updated_at")


@router.delete("/conversations/{cid}", status_code=204)
def delete_conversation(cid: uuid.UUID, user: CurrentUser, db: Db):
    db.delete(own(db, Conversation, cid, user))
    db.commit()


class Instruction(Body):
    text: str = Field("", max_length=8000)
    conversation_id: uuid.UUID | None = None
    template: str | None = None
    upload_id: uuid.UUID | None = None
    language: str | None = None
    # What to do with an Aadhaar, PAN or card number: ask the person, hide all but the end of it, or send it.
    private: Literal["ask", "hide", "send"] = "ask"


@router.post("/instructions", status_code=202)
def instruct(body: Instruction, user: AgreedUser, db: Db):
    """Start a task, or add details to the one that is waiting."""
    limiter.check(f"instruct:{user.id}", 30, 300)
    text = body.text.strip()
    if body.template and body.template not in WORKFLOWS:
        raise HTTPException(404, "Unknown template.")
    if not text and not body.template:
        raise HTTPException(422, "Tell me what you need.")
    if found := private_numbers(text):
        if body.private == "ask":  # nothing has been saved or sent yet
            raise HTTPException(409, {"code": "private", "private": found,
                                      "message": f"This looks like it contains a {' and a '.join(found)}."})
        if body.private == "hide":
            text = hide_numbers(text)
    try:
        engine.check_capacity(db, user.id)
    except engine.Overloaded as exc:
        raise HTTPException(429, str(exc), {"Retry-After": "10"}) from None
    language = known_language(body.language or detect_language(text, user.response_language))
    if body.conversation_id:
        conv = own(db, Conversation, body.conversation_id, user)
    else:
        conv = Conversation(user_id=user.id, language=language)
        db.add(conv)
        db.flush()
    waiting = db.scalar(select(Execution).where(
        Execution.conversation_id == conv.id, Execution.status.in_(("needs_clarification", "awaiting_approval")))
        .order_by(Execution.created_at.desc()).limit(1))
    if text:
        db.add(Message(conversation_id=conv.id, role="user", content=text, original_language=language))
    if waiting and text and not body.template:
        previous = waiting.status
        waiting.status = "understanding"
        db.commit()
        engine.submit(engine.follow_up_job, waiting.id, text, previous)
        return {"conversation_id": str(conv.id), "execution_id": str(waiting.id)}

    understanding = {}
    if body.upload_id:
        own(db, Upload, body.upload_id, user)
        understanding["upload_id"] = str(body.upload_id)
    ex = Execution(user_id=user.id, conversation_id=conv.id, instruction=text, language=language,
                   understanding=understanding, workflow=body.template or "",
                   title=WORKFLOWS[body.template].name if body.template else "")
    db.add(ex)
    db.flush()
    if body.template and conv.title == "New conversation":
        conv.title = ex.title
    record(db, user.id, "instructed", "You gave a new instruction" if text else f"You started: {ex.title}", execution=ex)
    db.commit()
    if text:
        engine.submit(engine.understand_job, ex.id, text)
    else:
        engine.submit(engine.begin_template, ex.id)
    return {"conversation_id": str(conv.id), "execution_id": str(ex.id)}


# ---- executions ---------------------------------------------------------------------------------


@router.get("/executions")
def executions(user: CurrentUser, db: Db, active: bool = False, limit: Annotated[int, Query(ge=1)] = 30):
    q = select(Execution).where(Execution.user_id == user.id, Execution.workflow != "none")
    if active:
        q = q.where(Execution.status.in_((*engine.ACTIVE, "failed")))
    return [execution_brief(e) for e in db.scalars(q.order_by(Execution.created_at.desc()).limit(min(limit, 100)))]


@router.get("/executions/{eid}")
def execution(eid: uuid.UUID, user: CurrentUser, db: Db):
    ex = own(db, Execution, eid, user)
    events = db.scalars(select(ActivityLog).where(ActivityLog.execution_id == eid).order_by(ActivityLog.id)).all()
    calls = db.scalars(select(IntegrationEvent).where(IntegrationEvent.execution_id == eid)
                       .order_by(IntegrationEvent.created_at)).all()
    return execution_out(db, ex) | {
        "events": [dump(e, "id", "event_type", "status", "tool_name", "summary", "created_at") for e in events],
        "sarvam_calls": [dump(c, "id", "product", "model", "purpose", "status", "latency_ms", "request_id",
                              "created_at") for c in calls]}


class Answers(Body):
    values: dict[str, Any] = Field(max_length=20)


def _act(fn, *args):
    try:
        return fn(*args)
    except engine.EngineError as exc:
        raise HTTPException(409, str(exc)) from None


@router.get("/executions/{eid}/receipt")
def execution_receipt(eid: uuid.UUID, user: CurrentUser, db: Db):
    ex = own(db, Execution, eid, user)
    if ex.status != "completed" or ex.workflow == "none":
        raise HTTPException(409, "A receipt is ready when the task is complete.")
    return JSONResponse(receipt(db, ex), headers={
        "Content-Disposition": f'attachment; filename="saksham-receipt-{str(eid)[:8]}.json"',
        "Cache-Control": "private, no-store"})


@router.post("/executions/{eid}/answers")
def answers(eid: uuid.UUID, body: Answers, user: AgreedUser, db: Db):
    ex = own(db, Execution, eid, user)
    if errors := _act(engine.answer, db, ex, user, body.values):
        raise HTTPException(422, {"message": "Check the highlighted answers.", "fields": errors})
    return execution_out(db, ex)


class ApproveBody(Body):
    skip: list[str] = Field([], max_length=20)
    version: str | None = Field(None, max_length=16)
    accept: list[str] = Field([], max_length=20)


@router.post("/executions/{eid}/approve", status_code=202)
def approve(eid: uuid.UUID, body: ApproveBody, user: AgreedUser, db: Db):
    ex = own(db, Execution, eid, user)
    _act(engine.approve, db, ex, body.skip, body.version, body.accept)
    return {"status": "executing"}


@router.post("/executions/{eid}/retry", status_code=202)
def retry(eid: uuid.UUID, user: AgreedUser, db: Db):
    _act(engine.retry, db, own(db, Execution, eid, user))
    return {"status": "retrying"}


@router.post("/executions/{eid}/cancel")
def cancel(eid: uuid.UUID, user: CurrentUser, db: Db):
    _act(engine.cancel, db, own(db, Execution, eid, user))
    return {"status": "cancelled"}


@router.delete("/executions/{eid}", status_code=204)
def delete_execution(eid: uuid.UUID, user: CurrentUser, db: Db):
    """Removes the request, its details, files, reminders and record. Tasks already on the list stay."""
    ex = own(db, Execution, eid, user)
    if ex.status in engine.BUSY:
        raise HTTPException(409, "This task is still running. Cancel it first.")
    # The bare count of Sarvam requests stays, so that deleting work does not reset the limits.
    db.execute(update(IntegrationEvent).where(IntegrationEvent.execution_id == eid).values(execution_id=None))
    db.delete(ex)
    record(db, user.id, "work_deleted", "You deleted a piece of work and its files")
    db.commit()


class SuggestBody(Body):
    key: str
    goal: str = Field("", max_length=300)


class Suggestions(BaseModel):
    items: list[str]


@router.post("/executions/{eid}/suggest")
def suggest(eid: uuid.UUID, body: SuggestBody, user: AgreedUser, db: Db):
    """Only when the user asks for ideas. They are shown for editing and never saved on their own."""
    ex = own(db, Execution, eid, user)
    f = WORKFLOWS[ex.workflow].field(body.key) if ex.workflow in WORKFLOWS else None
    if f is None or f.kind != "list":
        raise HTTPException(404, "There is nothing to suggest here.")
    goal = body.goal or ex.ledger.get("goal", {}).get("value") or ex.instruction
    if not goal:
        raise HTTPException(422, "Tell me the goal first.")
    lang, eid_ = ex.language, ex.id
    db.commit()
    from ..languages import language_name

    out = sarvam.structured(
        CallContext(user.id, eid_), "Suggest options you asked for",
        f"Suggest 4 to 7 short entries for the field '{f.label}' of a {WORKFLOWS[ex.workflow].name.lower()}. "
        f"Each at most 6 words, in {language_name(lang)}, in a sensible order. Organise the work only: no prices, "
        "quantities, doses, product names, or medical, legal or agronomic advice.",
        f"<goal>{goal}</goal>", Suggestions, max_tokens=1500)
    return {"items": [i[:120] for i in out.items if i.strip()][:7]}


@router.get("/executions/{eid}/events")
async def events(eid: uuid.UUID, request: Request, user: CurrentUser, db: Db,
                 last_event_id: Annotated[str | None, Header()] = None, after: int = 0):
    """Server-Sent Events read from the audit log, so what you see is what was recorded."""
    own(db, Execution, eid, user)
    db.close()
    cursor = int(last_event_id) if (last_event_id or "").isdigit() else after

    def poll(since: int):
        with SessionLocal() as s:
            rows = s.scalars(select(ActivityLog).where(ActivityLog.execution_id == eid, ActivityLog.id > since)
                             .order_by(ActivityLog.id)).all()
            status = s.scalar(select(Execution.status).where(Execution.id == eid))
            return [dump(r, "id", "event_type", "status", "tool_name", "summary", "created_at") for r in rows], status

    async def stream():
        nonlocal cursor
        known = None
        for tick in range(400):  # the browser reconnects and resumes from the last id
            if await request.is_disconnected():
                return
            rows, status = await asyncio.to_thread(poll, cursor)
            for r in rows:
                cursor = r["id"]
                yield f"id: {cursor}\nevent: activity\ndata: {json.dumps(r, ensure_ascii=False)}\n\n"
            if status != known:
                known = status
                yield f"event: status\ndata: {json.dumps({'status': status})}\n\n"
            elif tick % 20 == 0:
                yield ": keep-alive\n\n"
            await asyncio.sleep(0.7)

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"})


# ---- voice --------------------------------------------------------------------------------------------

AUDIO = {"audio/webm", "audio/mp4", "audio/ogg", "audio/mpeg", "audio/wav", "audio/x-wav"}


def _audio(file: UploadFile) -> tuple[bytes, str]:
    mime = (file.content_type or "").split(";")[0].strip()
    if mime not in AUDIO:
        raise HTTPException(415, "This audio format is not supported.")
    data = file.file.read(get_settings().max_upload_bytes + 1)
    if len(data) > get_settings().max_upload_bytes:
        raise HTTPException(413, "That recording is too long.")
    if len(data) < 400:
        raise HTTPException(422, "I did not hear anything. Try again.")
    return data, mime


@router.post("/voice/transcribe")
def transcribe(user: AgreedUser, db: Db, file: Annotated[UploadFile, File()],
               language: Annotated[str, Form()] = "unknown", mode: Annotated[str, Form()] = "instruction"):
    """`instruction` uses Saaras word for word. `notes` uses Dictate, which tidies long speech."""
    limiter.check(f"voice:{user.id}", 40, 600)
    data, mime = _audio(file)
    db.close()
    fn = sarvam.dictate if mode == "notes" else sarvam.transcribe
    heard = fn(CallContext(user.id), data, mime, language)
    if not heard.text:
        raise HTTPException(422, "I did not catch any words. Try again a little closer to the microphone.")
    return {"text": heard.text, "language": known_language(heard.language), "confidence": heard.confidence}


class SpeakBody(Body):
    text: str = Field(min_length=1, max_length=2400)
    language: str = "en-IN"


@router.post("/voice/speak")
def speak(body: SpeakBody, user: AgreedUser, db: Db):
    limiter.check(f"speak:{user.id}", 40, 600)
    pace = user.preferences.voice_pace
    db.close()
    return Response(sarvam.speak(CallContext(user.id), body.text, body.language, pace), media_type="audio/wav")


# ---- uploads and files -----------------------------------------------------------------------------------

SIGNATURES = {"application/pdf": (b"%PDF",), "image/png": (b"\x89PNG",), "image/jpeg": (b"\xff\xd8\xff",)}


@router.post("/uploads", status_code=202)
def upload(user: AgreedUser, db: Db, file: Annotated[UploadFile, File()], language: Annotated[str, Form()] = "en-IN"):
    limiter.check(f"upload:{user.id}", 10, 3600)
    mime = file.content_type or ""
    if mime not in SIGNATURES and mime != "text/plain":
        raise HTTPException(415, "Upload a PDF, PNG, JPG or text file.")
    limit = get_settings().max_upload_bytes
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"Files can be up to {limit // 1_000_000} MB.")
    if mime in SIGNATURES and not data.startswith(SIGNATURES[mime]):
        raise HTTPException(415, "The file's contents do not match its type.")
    up = Upload(user_id=user.id, filename=(file.filename or "document")[-200:])
    if mime == "text/plain":
        up.text, up.status = _decode(data)[:40000], "ready"
        if not up.text.strip():
            raise HTTPException(422, "There is no text in this file.")
    elif not sarvam.configured:
        sarvam.client  # raises the "not connected" message
    db.add(up)
    db.commit()
    if up.status != "ready":
        engine.pool.submit(_read_upload, up.id, user.id, data, mime, known_language(language))
    return dump(up, "id", "filename", "status", "error") | {"private": private_numbers(up.text or "")}


def _decode(data: bytes) -> str:
    """Windows Notepad can save UTF-16, and puts a mark at the start that says so."""
    wide = data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE))
    return tidy(data.decode("utf-16" if wide else "utf-8-sig", "replace"))


def _read_upload(upload_id, user_id, data: bytes, mime: str, language: str) -> None:
    name = "document" + {"application/pdf": ".pdf", "image/png": ".png", "image/jpeg": ".jpg"}[mime]
    try:
        text = tidy(sarvam.read_document(CallContext(user_id), name, data, mime, language))[:40000]
        change = {"text": text, "status": "ready"} if text.strip() else {
            "status": "failed", "error": "No text could be found in this file."}
    except SarvamError as exc:
        change = {"status": "failed", "error": exc.message}
    except Exception:
        change = {"status": "failed", "error": "This file could not be read."}
    with SessionLocal() as db:
        db.execute(update(Upload).where(Upload.id == upload_id).values(**change))
        db.commit()


@router.get("/uploads")
def uploads(user: CurrentUser, db: Db):
    rows = db.scalars(select(Upload).where(Upload.user_id == user.id).order_by(Upload.created_at.desc()))
    return [dump(u, "id", "filename", "status", "error", "created_at") for u in rows]


@router.get("/uploads/{uid}")
def upload_status(uid: uuid.UUID, user: CurrentUser, db: Db):
    u = own(db, Upload, uid, user)
    return dump(u, "id", "filename", "status", "error") | {"excerpt": u.text[:600], "private": private_numbers(u.text)}


@router.delete("/uploads/{uid}", status_code=204)
def delete_upload(uid: uuid.UUID, user: CurrentUser, db: Db):
    db.delete(own(db, Upload, uid, user))
    db.commit()


@router.get("/files")
def files(user: CurrentUser, db: Db, limit: Annotated[int, Query(ge=1)] = 20):
    rows = db.scalars(select(GeneratedFile).where(GeneratedFile.user_id == user.id)
                      .order_by(GeneratedFile.created_at.desc()).limit(min(limit, 100)))
    return [file_out(f) for f in rows]


MIMES = {"pdf": "application/pdf",
         "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
         "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}


@router.get("/files/{fid}/download")
def download(fid: uuid.UUID, user: CurrentUser, db: Db, inline: bool = False):
    from urllib.parse import quote

    f = own(db, GeneratedFile, fid, user)
    kind = "inline" if inline and f.file_type == "pdf" else "attachment"
    return Response(f.content, media_type=MIMES[f.file_type], headers={
        "Content-Disposition": f"{kind}; filename*=UTF-8''{quote(f.filename)}",
        "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store"})
