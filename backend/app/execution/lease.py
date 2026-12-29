"""One worker per task, across every server. The database row is the lock, so no extra service is needed.

A lease lasts 90 seconds and is renewed while the work goes on. If a server stops, its lease runs out and
another one continues from the last finished step.
"""

import logging
import threading
import time
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import timedelta

from sqlalchemy import or_, select, update

from ..core.db import SessionLocal
from ..models import Execution, now

log = logging.getLogger("saksham.lease")
OWNER = uuid.uuid4().hex
LENGTH = timedelta(seconds=90)
_held: set[uuid.UUID] = set()
_lock = threading.Lock()
_pause = threading.Event()  # never set; waiting on it is a sleep
_beating = False


class LeaseLost(Exception):
    """Another server took over. Stop at once and save nothing."""


def take(execution_id: uuid.UUID, wait: float) -> bool:
    end = time.monotonic() + wait
    while True:
        with SessionLocal() as db:
            won = db.execute(update(Execution).where(
                Execution.id == execution_id, or_(Execution.lease_until.is_(None), Execution.lease_until < now()))
                .values(lease_owner=OWNER, lease_until=now() + LENGTH)).rowcount
            db.commit()
            if won:
                with _lock:
                    _held.add(execution_id)
                _start_heartbeat()
                return True
            if db.scalar(select(Execution.id).where(Execution.id == execution_id)) is None:
                return False
        if time.monotonic() >= end:
            return False
        _pause.wait(0.05)


def give_back(execution_id: uuid.UUID) -> None:
    with _lock:
        _held.discard(execution_id)
    with SessionLocal() as db:
        db.execute(update(Execution).where(Execution.id == execution_id, Execution.lease_owner == OWNER)
                   .values(lease_owner=None, lease_until=None))
        db.commit()


@contextmanager
def holding(execution_id: uuid.UUID, wait: float = 15) -> Iterator[bool]:
    won = take(execution_id, wait)
    try:
        yield won
    finally:
        if won:
            give_back(execution_id)


def confirm(db, execution_id: uuid.UUID) -> None:
    """Call inside the transaction that saves work. A server that lost its lease cannot commit."""
    if not db.execute(update(Execution).where(Execution.id == execution_id, Execution.lease_owner == OWNER)
                      .values(lease_until=now() + LENGTH)).rowcount:
        raise LeaseLost


def _start_heartbeat() -> None:
    global _beating
    with _lock:
        if _beating:
            return
        _beating = True
    threading.Thread(target=_beat, name="lease-heartbeat", daemon=True).start()


def _beat() -> None:
    while True:
        _pause.wait(LENGTH.total_seconds() / 4)
        with _lock:
            ids = list(_held)
        if not ids:
            continue
        try:
            with SessionLocal() as db:
                db.execute(update(Execution).where(Execution.id.in_(ids), Execution.lease_owner == OWNER)
                           .values(lease_until=now() + LENGTH))
                db.commit()
        except Exception:
            log.exception("could not renew leases")
