"""A receipt for finished work: what was asked, what was approved, what ran, and what came out."""

import hashlib
import json

from sqlalchemy import select

from ..models import Approval, Execution, GeneratedFile, IntegrationEvent
from .workflows import values


def digest(data) -> str:
    text = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"), default=str)
    return hashlib.sha256(text.encode()).hexdigest()


def plan_version(ex: Execution) -> str:
    """Changes whenever a fact or a step changes, so an approval can name exactly what was on the screen."""
    return digest({"workflow": ex.workflow, "facts": values(ex.ledger),
                   "steps": [[s.key, s.tool_name] for s in ex.steps]})[:16]


def receipt(db, ex: Execution) -> dict:
    approvals = db.scalars(select(Approval).where(Approval.execution_id == ex.id).order_by(Approval.approved_at)).all()
    files = db.scalars(select(GeneratedFile).where(GeneratedFile.execution_id == ex.id)
                       .order_by(GeneratedFile.created_at)).all()
    calls = db.scalars(select(IntegrationEvent).where(IntegrationEvent.execution_id == ex.id)
                       .order_by(IntegrationEvent.created_at)).all()
    body = {
        "task": str(ex.id), "title": ex.title, "job": ex.workflow, "request": ex.instruction,
        "started_at": ex.started_at, "completed_at": ex.completed_at,
        "facts": {k: {"value": v["value"], "source": v["source"], "your_words": v.get("evidence", "")}
                  for k, v in ex.ledger.items()},
        "approvals": [{"at": a.approved_at, "plan_version": a.plan_snapshot.get("version"),
                       "accepted_warnings": a.plan_snapshot.get("accepted", [])} for a in approvals],
        "compliance": ex.understanding.get("compliance", []),
        "steps": [{"step": s.description, "tool": s.tool_name, "status": s.status, "attempts": s.attempts,
                   "checks": s.checks} for s in ex.steps],
        "files": [{"name": f.filename, "bytes": f.size, "sha256": f.sha256} for f in files],
        "sarvam_requests": [{"product": c.product, "model": c.model, "for": c.purpose, "status": c.status,
                             "request_id": c.request_id, "tokens": (c.input_tokens or 0) + (c.output_tokens or 0) or None,
                             "prompt_version": c.prompt_version} for c in calls],
        "recovered_after_restart": ex.recoveries,
    }
    body = json.loads(json.dumps(body, ensure_ascii=False, default=lambda d: d.isoformat()))
    # Anyone can check that a receipt was not edited: hash everything except this field, keys sorted, no spaces.
    return body | {"sha256": digest(body)}
