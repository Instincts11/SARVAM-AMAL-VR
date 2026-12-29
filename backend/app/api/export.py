"""Data portability: one archive with everything that belongs to a person."""

import io
import json
import uuid
import zipfile
from datetime import datetime

from sqlalchemy import select

from ..models import (
    ActivityLog, Automation, AutomationRun, Conversation, Execution, GeneratedFile, Message, Notification, Reminder,
    StudioJob, Task, Upload, User,
)

HIDDEN = {"password_hash", "content", "lease_owner", "lease_until"}  # `content` is added back for messages
OWNED = {"conversations": Conversation, "tasks": Task, "work": Execution, "reminders": Reminder, "files": GeneratedFile,
         "documents_read": Upload, "voice_notes_and_research": StudioJob, "automations": Automation, "notifications": Notification, "activity": ActivityLog}


def _row(item, keep: tuple[str, ...] = ()) -> dict:
    return {c.key: getattr(item, c.key) for c in item.__mapper__.column_attrs if c.key not in HIDDEN or c.key in keep}


def _plain(value):
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, uuid.UUID):
        return str(value)
    raise TypeError(type(value).__name__)


def export_archive(db, user: User) -> bytes:
    data = {"profile": _row(user) | {"preferences": _row(user.preferences)}}
    for name, model in OWNED.items():
        data[name] = [_row(x) for x in db.scalars(select(model).where(model.user_id == user.id))]
    data["messages"] = [_row(m, ("content",)) for m in db.scalars(
        select(Message).join(Conversation, Conversation.id == Message.conversation_id)
        .where(Conversation.user_id == user.id).order_by(Message.created_at))]
    data["automation_runs"] = [_row(r) for r in db.scalars(
        select(AutomationRun).join(Automation, Automation.id == AutomationRun.automation_id)
        .where(Automation.user_id == user.id))]
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for name, rows in data.items():
            z.writestr(f"{name}.json", json.dumps(rows, ensure_ascii=False, indent=1, default=_plain))
        for f in db.scalars(select(GeneratedFile).where(GeneratedFile.user_id == user.id)):
            safe = f.filename.replace("/", "-").replace("\\", "-")
            z.writestr(f"files/{str(f.id)[:8]}-{safe}", f.content)
    return out.getvalue()
