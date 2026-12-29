import hashlib
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta
from threading import Lock
from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import Cookie, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from ..models import AuthSession, User, now
from .config import get_settings
from .db import get_db

COOKIE = "saksham_session"
_hasher = PasswordHasher()
_DUMMY = _hasher.hash("not-a-real-password")
Db = Annotated[Session, Depends(get_db)]


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(stored: str | None, password: str) -> bool:
    """Always does the same work, so timing does not reveal whether an account exists."""
    try:
        return _hasher.verify(stored or _DUMMY, password) and stored is not None
    except (VerificationError, InvalidHashError):
        return False


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def start_session(db: Session, response: Response, user: User) -> None:
    s = get_settings()
    token = secrets.token_urlsafe(32)
    lifetime = timedelta(days=s.session_days)
    db.add(AuthSession(token_hash=_digest(token), user_id=user.id, expires_at=now() + lifetime))
    db.commit()
    response.set_cookie(COOKIE, token, max_age=int(lifetime.total_seconds()), httponly=True,
                        secure=s.is_production, samesite="lax", path="/")


def end_session(db: Session, response: Response, token: str | None) -> None:
    if token and (row := db.get(AuthSession, _digest(token))):
        db.delete(row)
        db.commit()
    response.delete_cookie(COOKIE, path="/")


def current_user(db: Db, saksham_session: Annotated[str | None, Cookie()] = None) -> User:
    row = db.get(AuthSession, _digest(saksham_session)) if saksham_session else None
    if row is None or row.expires_at < now():
        raise HTTPException(401, "Please sign in.")
    return db.get(User, row.user_id)


CurrentUser = Annotated[User, Depends(current_user)]


class RateLimiter:
    """Sliding window, in memory. Enough for one instance; use Redis before running several."""

    def __init__(self):
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str, limit: int, seconds: int) -> None:
        t = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] < t - seconds:
                hits.popleft()
            if len(hits) >= limit:
                raise HTTPException(429, "Too many requests. Wait a little and try again.")
            hits.append(t)
            if len(self._hits) > 20_000:
                self._hits.clear()


limiter = RateLimiter()


def client_ip(request: Request) -> str:
    # Render appends the address it saw, so the last entry is the one a client cannot forge.
    # Behind the website's proxy many visitors share it, so limits by address are generous and
    # sign-in attempts are also limited by email.
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[-1].strip() or (request.client.host if request.client else "unknown")
