import uuid
from datetime import datetime
from typing import Any, TypeVar

from fastapi import HTTPException
from pydantic import BaseModel, model_validator
from sqlalchemy import select

from ..compliance import review, tidy_all
from ..execution.engine import preview
from ..execution.receipt import plan_version
from ..models import Execution, GeneratedFile, User

T = TypeVar("T")


class Body(BaseModel):
    """A request body without the invisible control characters that come with pasted text."""

    @model_validator(mode="before")
    @classmethod
    def _tidy(cls, data):
        return tidy_all(data)


def own(db, model: type[T], item_id: uuid.UUID, user) -> T:
    """The single place records are looked up by id. Someone else's record is simply not found."""
    row = db.scalar(select(model).where(model.id == item_id, model.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Not found.")
    return row


def dump(row: Any, *fields: str) -> dict:
    out = {}
    for f in fields:
        v = getattr(row, f)
        out[f] = v.isoformat() if isinstance(v, datetime) else str(v) if isinstance(v, uuid.UUID) else v
    return out


def file_out(f: GeneratedFile) -> dict:
    return dump(f, "id", "execution_id", "filename", "file_type", "size", "sha256", "verification_status", "created_at")


def execution_brief(ex: Execution) -> dict:
    done = sum(s.status == "done" for s in ex.steps)
    return dump(ex, "id", "conversation_id", "workflow", "title", "status", "error_message", "created_at",
                "completed_at") | {
        "steps_done": done, "steps_total": sum(s.status != "skipped" for s in ex.steps),
        "current_step": next((s.description for s in ex.steps if s.status == "running"), None)}


def execution_out(db, ex: Execution) -> dict:
    from ..execution.workflows import WORKFLOWS

    wf = WORKFLOWS.get(ex.workflow)
    waiting = ex.status == "awaiting_approval"
    user = db.get(User, ex.user_id) if waiting else None
    files = db.scalars(select(GeneratedFile).where(GeneratedFile.execution_id == ex.id)).all()
    return execution_brief(ex) | dump(ex, "instruction", "language", "understanding", "questions", "result",
                                      "verification", "started_at") | {
        "facts": [
            {"key": f.key, "label": f.label, "kind": f.kind, "required": f.required,
             "options": [{"value": k, "label": v} for k, v in f.options],
             **(ex.ledger.get(f.key) or {"value": None, "source": "missing", "evidence": ""})}
            for f in (wf.fields if wf else ())
        ],
        "steps": [dump(s, "key", "description", "tool_name", "expected_output", "depends_on", "optional", "status",
                       "checks", "error", "attempts", "started_at", "completed_at") for s in ex.steps],
        "files": [file_out(f) for f in files],
        "plan_version": plan_version(ex) if ex.status == "awaiting_approval" else None,
        "preview": preview(ex, user) if waiting else None,
        "compliance": review(db, ex, user) if waiting else ex.understanding.get("compliance", []),
    }
