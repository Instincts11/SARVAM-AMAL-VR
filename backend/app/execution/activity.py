from ..models import ActivityLog, Execution


def record(db, user_id, event: str, summary: str, *, execution: Execution | None = None, status: str = "ok",
           tool: str | None = None, **meta) -> None:
    """Audit trail. Store short summaries, never message bodies or file contents."""
    db.add(ActivityLog(user_id=user_id, execution_id=execution.id if execution else None, event_type=event,
                       status=status, tool_name=tool, summary=summary[:400], meta=meta))
