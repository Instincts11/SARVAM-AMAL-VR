from datetime import timedelta
from typing import Annotated
from zoneinfo import available_timezones

from fastapi import APIRouter, Cookie, HTTPException, Request, Response
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import delete, select

from ..core.security import (
    COOKIE, CurrentUser, Db, client_ip, end_all_sessions, end_session, hash_password, limiter, start_session, verify_password,
)
from ..compliance import NOTICE_VERSION, gstin
from ..execution import engine
from ..execution.activity import record
from ..integrations.sarvam import sarvam
from ..languages import LANGUAGES
from ..models import AuthSession, Conversation, Execution, IdempotencyKey, User, UserPreferences, now
from .common import Body, dump
from .export import export_archive

router = APIRouter(prefix="/api", tags=["account"])


class Credentials(BaseModel):
    email: str = Field(max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=200)

    @field_validator("email")
    @classmethod
    def lower(cls, v: str) -> str:
        return v.strip().lower()


class Entry(BaseModel):
    agreed: bool = False  # ticked the box: 18 or older, and agrees to the privacy notice and terms


class Registration(Credentials, Entry):
    name: str = Field(min_length=1, max_length=120)


def me_out(user: User) -> dict:
    return dump(user, "id", "email", "is_guest", "name", "profession", "organisation", "work_description",
                "preferred_language", "response_language", "timezone", "onboarded", "gstin", "address") | {
        "consent": {"active": user.consent_version == NOTICE_VERSION, "version": user.consent_version,
                    "current": NOTICE_VERSION, "at": user.consent_at.isoformat() if user.consent_at else None},
        "preferences": dump(user.preferences, "work_start", "work_end", "interaction_mode", "output_style",
                            "speaking_style", "voice_pace", "common_tasks", "notifications", "retention_days"),
        "sarvam_connected": sarvam.configured, "voice_agent": sarvam.voice_configured,
    }


def _agree(db, user: User) -> None:
    user.consent_version, user.consent_at = NOTICE_VERSION, now()
    record(db, user.id, "consent_given", "You agreed to the privacy notice", version=NOTICE_VERSION)


@router.post("/auth/register", status_code=201)
def register(body: Registration, request: Request, response: Response, db: Db,
             saksham_session: Annotated[str | None, Cookie()] = None):
    limiter.check(f"register:{client_ip(request)}", 200, 3600)
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise HTTPException(409, "An account with this email already exists. Sign in instead.")
    user = None
    if saksham_session:
        try:
            from ..core.security import current_user

            user = current_user(db, saksham_session)
        except HTTPException:
            user = None
    if user is None or not user.is_guest:
        user = User(preferences=UserPreferences())
        db.add(user)
    # A guest who registers keeps everything they made.
    user.email, user.password_hash, user.name, user.is_guest = body.email, hash_password(body.password), body.name, False
    db.flush()
    if body.agreed:
        _agree(db, user)
    start_session(db, response, user)
    return me_out(user)


@router.post("/auth/login")
def login(body: Credentials, request: Request, response: Response, db: Db):
    limiter.check(f"login:{client_ip(request)}", 300, 900)
    limiter.check(f"login:{body.email}", 8, 900)
    user = db.scalar(select(User).where(User.email == body.email))
    if not verify_password(user.password_hash if user else None, body.password):
        raise HTTPException(401, "The email or password is not correct.")
    start_session(db, response, user)
    return me_out(user)


@router.post("/auth/guest", status_code=201)
def guest(request: Request, response: Response, db: Db, body: Entry | None = None):
    limiter.check(f"guest:{client_ip(request)}", 400, 3600)
    limiter.check("guest:all", 300, 3600)
    user = User(is_guest=True, name="Guest", preferences=UserPreferences())
    db.add(user)
    db.flush()
    if body and body.agreed:
        _agree(db, user)
    start_session(db, response, user)
    return me_out(user)


@router.post("/me/consent")
def consent(body: Entry, user: CurrentUser, db: Db):
    """Agree, or take it back. Taking it back stops work that is running and everything that would reach Sarvam.
    Files, tasks, the data download and deletion stay available."""
    if body.agreed:
        _agree(db, user)
    elif user.consent_version:
        user.consent_version = user.consent_at = None
        record(db, user.id, "consent_withdrawn", "You withdrew your agreement to the privacy notice")
        db.commit()
        for ex in db.scalars(select(Execution).where(
                Execution.user_id == user.id, Execution.status.in_(engine.BUSY))).all():
            try:
                engine.cancel(db, ex)
            except engine.EngineError:
                pass  # it finished in the meantime
    db.commit()
    return me_out(user)


@router.post("/auth/logout", status_code=204)
def logout(response: Response, db: Db, saksham_session: Annotated[str | None, Cookie()] = None):
    end_session(db, response, saksham_session)


@router.get("/me")
def me(user: CurrentUser):
    return me_out(user)


class ProfileUpdate(Body):
    name: str | None = Field(None, max_length=120)
    profession: str | None = Field(None, max_length=60)
    organisation: str | None = Field(None, max_length=160)
    gstin: str | None = Field(None, max_length=30)
    address: str | None = Field(None, max_length=400)
    work_description: str | None = Field(None, max_length=1000)
    preferred_language: str | None = None
    response_language: str | None = None
    timezone: str | None = None
    onboarded: bool | None = None
    work_start: str | None = Field(None, pattern=r"^\d\d:\d\d$")
    work_end: str | None = Field(None, pattern=r"^\d\d:\d\d$")
    interaction_mode: str | None = Field(None, pattern="^(voice|text|both)$")
    output_style: str | None = Field(None, pattern="^(concise|detailed)$")
    speaking_style: str | None = Field(None, pattern="^(formal|modern-colloquial|code-mixed)$")
    voice_pace: float | None = Field(None, ge=0.7, le=1.3)
    common_tasks: list[str] | None = Field(None, max_length=20)
    notifications: dict[str, bool] | None = None
    retention_days: int | None = Field(None, ge=0, le=365)

    @field_validator("preferred_language", "response_language")
    @classmethod
    def language(cls, v):
        if v is not None and v not in LANGUAGES:
            raise ValueError("Unsupported language")
        return v

    @field_validator("gstin")
    @classmethod
    def tax_number(cls, v):
        return gstin(v) if v and v.strip() else "" if v is not None else None

    @field_validator("timezone")
    @classmethod
    def zone(cls, v):
        if v is not None and v not in available_timezones():
            raise ValueError("Unknown time zone")
        return v


@router.patch("/me")
def update_me(body: ProfileUpdate, user: CurrentUser, db: Db):
    prefs = {"work_start", "work_end", "interaction_mode", "output_style", "speaking_style", "voice_pace",
             "common_tasks", "notifications", "retention_days"}
    for key, value in body.model_dump(exclude_unset=True, exclude_none=True).items():
        if key == "retention_days":
            value = value or None  # 0 means keep until I delete it
        setattr(user.preferences if key in prefs else user, key, value)
    db.commit()
    return me_out(user)


@router.post("/auth/logout-everywhere", status_code=204)
def logout_everywhere(user: CurrentUser, response: Response, db: Db):
    end_all_sessions(db, user, response)


@router.get("/me/export")
def export_me(user: CurrentUser, db: Db):
    """Everything SAKSHAM keeps about you, as readable JSON with your files, in one archive."""
    limiter.check(f"export:{user.id}", 5, 3600)
    return Response(export_archive(db, user), media_type="application/zip", headers={
        "Content-Disposition": 'attachment; filename="saksham-my-data.zip"', "Cache-Control": "private, no-store"})


@router.delete("/me", status_code=204)
def delete_me(user: CurrentUser, response: Response, db: Db):
    """Deletes the account and, through cascading keys, everything that belongs to it."""
    db.execute(delete(User).where(User.id == user.id))
    db.commit()
    response.delete_cookie(COOKIE, path="/")


def purge_expired(db) -> None:
    """Honour retention settings, and remove guests who left."""
    db.execute(delete(AuthSession).where(AuthSession.expires_at < now()))
    db.execute(delete(IdempotencyKey).where(IdempotencyKey.created_at < now() - timedelta(days=1)))
    db.execute(delete(User).where(User.is_guest, User.created_at < now() - timedelta(days=14)))
    for user_id, days in db.execute(select(UserPreferences.user_id, UserPreferences.retention_days)
                                    .where(UserPreferences.retention_days.is_not(None))).all():
        db.execute(delete(Conversation).where(Conversation.user_id == user_id, Conversation.saved.is_(False),
                                              Conversation.updated_at < now() - timedelta(days=days)))
    db.commit()
