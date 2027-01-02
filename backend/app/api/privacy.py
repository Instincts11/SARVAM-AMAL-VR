"""What SAKSHAM holds about a person, who has received it, and what still needs their attention."""

from datetime import timedelta

from fastapi import APIRouter
from sqlalchemy import func, select

from ..compliance import NOTICE_VERSION, finding, private_numbers
from ..core.config import get_settings
from ..core.security import CurrentUser, Db
from ..models import (
    Automation, Conversation, Execution, GeneratedFile, IntegrationEvent, Reminder, StudioJob, Task, Upload, now,
)

router = APIRouter(prefix="/api", tags=["privacy"])
HELD = {"Conversations": Conversation, "Pieces of work": Execution, "Files": GeneratedFile, "Documents read": Upload,
        "Voice notes and research": StudioJob, "Tasks": Task, "Reminders": Reminder, "Automations": Automation}


@router.get("/public/operator")
def operator():
    """Who runs this site. The privacy notice shows it, and says so plainly when it has not been filled in."""
    s = get_settings()
    return {"name": s.operator_name, "address": s.operator_address, "grievance_name": s.grievance_name,
            "grievance_email": s.grievance_email, "sarvam_retention_days": s.sarvam_retention_days,
            "notice_version": NOTICE_VERSION}


@router.get("/compliance")
def compliance(user: CurrentUser, db: Db):
    s, checks = get_settings(), []

    def add(key, good: bool, yes: str, no: str, text: str = "", link: str = ""):
        checks.append(finding(key, "ok" if good else "check", yes if good else no, "" if good else text, link))

    agreed = user.consent_version == NOTICE_VERSION
    checks.append(finding("consent", "ok" if agreed else "must",
                          "You agreed to the current privacy notice" if agreed else "You have not agreed to the privacy notice",
                          "" if agreed else "Nothing you write or say is sent to Sarvam until you do."))
    texts = [*db.scalars(select(Upload.text).where(Upload.user_id == user.id)),
             *db.scalars(select(Execution.instruction).where(Execution.user_id == user.id))]
    risky = sum(bool(private_numbers(t)) for t in texts)
    add("private", not risky, "No Aadhaar, PAN or card number in your requests or documents",
        f"{risky} of your requests or documents contain an Aadhaar, PAN or card number",
        "Delete them when you no longer need them: documents in Settings, requests from their full record.", "/settings#your-data")
    add("retention", user.is_guest or bool(user.preferences.retention_days),
        "Guest work is removed after 14 days" if user.is_guest else
        f"Conversations are deleted after {user.preferences.retention_days} days",
        "Old conversations are kept until you delete them", "Choose a time in Settings if you do not need them for long.",
        "/settings#your-data")
    invoices = db.scalar(select(func.count()).select_from(Execution).where(
        Execution.user_id == user.id, Execution.workflow == "invoice"))
    if invoices or user.gstin:
        add("business", bool(user.gstin and user.address), "Your GSTIN and address are ready for invoices",
            "Your invoices do not show a GSTIN and address", "If you are registered for GST, add both.", "/settings#business")
    accepted = sum(any(x.get("accepted") for x in (u or {}).get("compliance", [])) for u in db.scalars(
        select(Execution.understanding).where(Execution.user_id == user.id, Execution.status == "completed")))
    if accepted:
        checks.append(finding("accepted", "check", f"You went ahead with a serious warning {accepted} time{'s' * (accepted != 1)}",
                              "The full record of each piece of work shows which.", "/activity"))
    add("contact", bool(s.operator_name and s.grievance_email), "This site names a person you can complain to",
        "The people who run this site have not published a contact yet", "Ask them for one before you rely on it for business.",
        "/privacy")
    add("sarvam", s.sarvam_retention_days is not None,
        "This site has said how long Sarvam keeps your content",
        "This site has not said how long Sarvam keeps your content",
        "Unless the site’s owner chooses a period, Sarvam keeps it with no end date.", "/privacy")

    sent = db.execute(select(IntegrationEvent.product, func.count(), func.max(IntegrationEvent.created_at)).where(
        IntegrationEvent.user_id == user.id, IntegrationEvent.created_at > now() - timedelta(days=30))
        .group_by(IntegrationEvent.product).order_by(func.count().desc())).all()
    return {
        "checks": sorted(checks, key=lambda x: ("must", "check", "ok").index(x["level"])),
        "held": [{"name": name, "count": db.scalar(select(func.count()).select_from(m).where(m.user_id == user.id))}
                 for name, m in HELD.items()],
        "sent": [{"product": p, "count": n, "last": last.isoformat()} for p, n, last in sent],
    }
