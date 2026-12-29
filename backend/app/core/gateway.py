"""The one door every request passes through, written as plain ASGI so streams are not buffered.

In order: request id, API version, cross-site check, load shedding, body size, idempotency, then metrics and the log line.
"""

import asyncio
import hashlib
import json
import logging
import re
import time
import uuid
from datetime import timedelta
from http.cookies import SimpleCookie

from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError

from ..models import AuthSession, IdempotencyKey, now
from .config import get_settings
from .db import SessionLocal
from .observe import metrics, request_id

log = logging.getLogger("saksham.http")
SAFE = ("GET", "HEAD", "OPTIONS")
PROBES = ("/api/health", "/api/live", "/api/ready", "/api/metrics")
ABANDONED = timedelta(minutes=2)


class Gateway:
    def __init__(self, app):
        self.app, self.busy = app, 0
        metrics.gauges["saksham_http_in_flight"] = lambda: self.busy

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = {k.decode("latin-1").lower(): v.decode("latin-1") for k, v in scope["headers"]}
        given = headers.get("x-request-id", "")
        rid = given if re.fullmatch(r"[\w-]{8,64}", given) else uuid.uuid4().hex[:12]
        token = request_id.set(rid)
        started, status, method = time.perf_counter(), 0, scope["method"]
        if scope["path"].startswith("/api/v1/"):
            path = "/api/" + scope["path"][8:]
            scope = {**scope, "path": path, "raw_path": path.encode()}
        path = scope["path"]
        settings = get_settings()
        limit = settings.max_upload_bytes + 200_000 if headers.get("content-type", "").startswith(
            "multipart/") else settings.max_json_bytes
        too_big = False

        async def reply(message):
            nonlocal status
            if message["type"] == "http.response.start":
                if too_big and not status:
                    status = 413
                    await self._refuse(send, rid, 413, "That is too large to send.")
                    return
                status = message["status"]
                message = {**message, "headers": [*message.get("headers", []), (b"x-request-id", rid.encode()),
                                                  (b"x-api-version", b"1")]}
            elif too_big and status == 413:
                return
            await send(message)

        async def refuse(code: int, text: str, **extra):
            nonlocal status
            status = code
            await self._refuse(send, rid, code, text, **extra)

        size = 0

        async def counted():
            nonlocal size, too_big
            message = await receive()
            size += len(message.get("body", b""))
            if size > limit:
                too_big = True
                return {"type": "http.request", "body": b"", "more_body": False}
            return message

        streaming = path.endswith("/events")
        counts = not streaming and path not in PROBES
        self.busy += counts
        try:
            # A custom header cannot be sent cross-site without a CORS preflight, which this API never grants.
            if method not in SAFE and headers.get("x-saksham") != "1":
                await refuse(403, "Request refused.")
            elif counts and self.busy > settings.max_requests_at_once:
                await refuse(503, "SAKSHAM is very busy. Try again in a few seconds.", retry_after=3)
            elif headers.get("content-length", "0").isdigit() and int(headers.get("content-length", "0")) > limit:
                await refuse(413, "That is too large to send.")
            elif method == "POST" and "idempotency-key" in headers and not path.startswith("/api/auth/"):
                await self._once(scope, counted, reply, refuse, headers)
            else:
                await self.app(scope, counted, reply)
        except Exception:
            log.exception("unhandled error id=%s path=%s", rid, path)
            if not status:
                await refuse(500, "Something went wrong on our side.")
        finally:
            self.busy -= counts
            took = time.perf_counter() - started
            route = getattr(scope.get("route"), "path", "unmatched")
            metrics.add("saksham_http_requests_total", method=method, route=route, status=status)
            if not streaming:
                metrics.observe("saksham_http_seconds", took, route=route)
            log.info("%s %s %s %.0fms id=%s", method, path, status, took * 1000, rid)
            request_id.reset(token)

    @staticmethod
    async def _refuse(send, rid: str, code: int, text: str, retry_after: int | None = None) -> None:
        body = json.dumps({"detail": text, "id": rid}).encode()
        headers = [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode()),
                   (b"x-request-id", rid.encode())]
        if retry_after:
            headers.append((b"retry-after", str(retry_after).encode()))
        await send({"type": "http.response.start", "status": code, "headers": headers})
        await send({"type": "http.response.body", "body": body})

    async def _once(self, scope, receive, reply, refuse, headers) -> None:
        """The same key from the same person runs once. A repeat gets the first answer back."""
        key = headers["idempotency-key"]
        if not re.fullmatch(r"[\w-]{8,100}", key):
            return await refuse(422, "The Idempotency-Key must be 8 to 100 letters, digits or dashes.")
        body, more = b"", True
        while more:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body += message.get("body", b"")
            more = message.get("more_body", False)
        cookie = SimpleCookie(headers.get("cookie", "")).get("saksham_session")
        mark = hashlib.sha256(scope["path"].encode() + b"\n" + body).hexdigest()
        row_id, found = await asyncio.to_thread(_claim, cookie.value if cookie else "", key, mark)
        if found == "mismatch":
            return await refuse(422, "This Idempotency-Key was already used for a different request.")
        if found == "running":
            return await refuse(409, "The same request is still being handled.", retry_after=1)
        if found:
            code, text = found
            data = text.encode()
            await reply({"type": "http.response.start", "status": code, "headers": [
                (b"content-type", b"application/json"), (b"content-length", str(len(data)).encode()),
                (b"idempotent-replay", b"true")]})
            return await reply({"type": "http.response.body", "body": data})

        sent, parts, code, is_json = False, [], 0, False

        async def replay():
            nonlocal sent
            if sent:
                return await receive()
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}

        async def keep(message):
            nonlocal code, is_json
            if message["type"] == "http.response.start":
                code = message["status"]
                is_json = any(k.lower() == b"content-type" and v.startswith(b"application/json")
                              for k, v in message.get("headers", []))
            elif is_json:
                parts.append(message.get("body", b""))
            if row_id and message["type"] == "http.response.body" and not message.get("more_body"):
                # Saved before the client can see the answer, so a repeat can never slip in between.
                text = b"".join(parts).decode() if is_json and code < 300 else None
                await asyncio.to_thread(_settle, row_id, code, text)
            await reply(message)

        try:
            await self.app(scope, replay, keep)
        except Exception:
            if row_id:
                await asyncio.to_thread(_settle, row_id, 500, None)
            raise


def _claim(token: str, key: str, mark: str):
    """Returns the claimed row, or what is known about the earlier request."""
    with SessionLocal() as db:
        session = db.get(AuthSession, hashlib.sha256(token.encode()).hexdigest()) if token else None
        if session is None:
            return None, None  # not signed in: the endpoint itself will refuse
        row_id = hashlib.sha256(f"{session.user_id}|{key}".encode()).hexdigest()
        db.add(IdempotencyKey(id=row_id, user_id=session.user_id, fingerprint=mark))
        try:
            db.commit()
            return row_id, None
        except IntegrityError:
            db.rollback()
        row = db.get(IdempotencyKey, row_id)
        if row is None:
            return None, "running"
        if row.fingerprint != mark:
            return None, "mismatch"
        if row.status is not None:
            return None, (row.status, row.response)
        # The server stopped half way. One request may take over.
        won = db.execute(update(IdempotencyKey).where(
            IdempotencyKey.id == row_id, IdempotencyKey.status.is_(None),
            IdempotencyKey.created_at < now() - ABANDONED).values(created_at=now())).rowcount
        db.commit()
        return (row_id, None) if won else (None, "running")


def _settle(row_id: str, status: int, text: str | None) -> None:
    """Keep a success. Forget a failure, so that the person can try again."""
    with SessionLocal() as db:
        if text is None:
            db.execute(delete(IdempotencyKey).where(IdempotencyKey.id == row_id))
        else:
            db.execute(update(IdempotencyKey).where(IdempotencyKey.id == row_id).values(status=status, response=text))
        db.commit()
