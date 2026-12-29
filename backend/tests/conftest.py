"""Tests run on a throwaway database. Sarvam is replaced at the HTTP layer, so the real SDK and the
real request and response handling are exercised without a key or credits."""

import json
import os
import tempfile
import threading
import time
from pathlib import Path

_dir = tempfile.mkdtemp(prefix="saksham-test-")
os.environ |= {"DATABASE_URL": os.environ.get("TEST_DATABASE_URL") or f"sqlite:///{Path(_dir, 'test.db').as_posix()}",
               "SARVAM_API_KEY": "test-key",
               "RUN_SCHEDULER": "false", "ENVIRONMENT": "development"}

import httpx  # noqa: E402
import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core import security  # noqa: E402
from app.core.db import Base, engine  # noqa: E402
from app.integrations.sarvam import breaker, sarvam  # noqa: E402
from app.main import app  # noqa: E402


class FakeSarvam:
    def __init__(self):
        self.lock = threading.Lock()
        self.reset()

    def reset(self):
        self.readings: list[dict] = []
        self.second: dict | None = None  # set it to make the second reader disagree
        self._shared: dict[str, dict] = {}
        self.draft: dict = {"title": "Draft", "sections": [], "actions": []}
        self.claims: list[dict] = []
        self.prism_choice = "quotation"
        self.translate = lambda text, target: text
        self.fail: dict[str, list[int]] = {}
        self.fail_model: str | None = None
        self.calls: list[tuple[str, dict]] = []

    def _reading(self, body: dict) -> dict:
        """Two models read each request in parallel, so whichever asks second gets the same script."""
        said = body["messages"][1]["content"]
        with self.lock:
            reading = self._shared.pop(said, None) or self._shared.setdefault(said, self.readings.pop(0))
        return self.second if self.second and body["model"] != "sarvam-105b" else reading

    def __call__(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path
        body = json.loads(request.content) if "json" in request.headers.get("content-type", "") else {}
        self.calls.append((path, body))
        assert request.headers["api-subscription-key"] == "test-key"
        if queue := self.fail.get(path):
            code = queue.pop(0)
            if code:
                return httpx.Response(code, json={"error": {"message": "x", "code": "x", "request_id": "r"}})
        if path == "/v2/chat/completions":
            if body["model"] == self.fail_model:
                return httpx.Response(429, json={"error": {"message": "x", "code": "x", "request_id": "r"}})
            name = body["response_format"]["json_schema"]["name"]
            content = {"Reading": lambda: self._reading(body), "Draft": lambda: self.draft,
                       "Prose": lambda: {k: v for k, v in self.draft.items() if k != "actions"},
                       "Review": lambda: {"unsupported": self.claims},
                       "Suggestions": lambda: {"items": ["Prepare soil", "Sow"]}}[name]()
            return httpx.Response(200, json={
                "id": "chat-1", "object": "chat.completion", "created": 1, "model": body["model"],
                "usage": {"prompt_tokens": 1000, "completion_tokens": 200, "total_tokens": 1200},
                "choices": [{"index": 0, "finish_reason": "stop",
                             "message": {"role": "assistant", "content": json.dumps(content)}}]})
        if path == "/v2/systemone":
            answers = {}
            for key, q in body["questions"].items():
                answers[key] = {"type": "noul", "noul": 0.95 if key == "fulfils" else 0.04} if q["type"] == "noul" else {
                    "type": "choice", "choice": self.prism_choice, "confidence": 0.9,
                    "probabilities": {self.prism_choice: 0.9}}
            return httpx.Response(200, json={"model": "sarvam-prism", "answers": answers,
                                             "usage": {"input_tokens": 1, "output_tokens": 0}})
        if path == "/translate":
            return httpx.Response(200, json={
                "request_id": "t", "source_language_code": "en-IN",
                "translated_text": self.translate(body["input"], body["target_language_code"])})
        if path == "/speech-to-text":
            return httpx.Response(200, json={"request_id": "s", "transcript": "ക്വട്ടേഷൻ വേണം", "language_code": "ml-IN",
                                             "language_probability": 0.42})
        if path == "/text-to-speech":
            return httpx.Response(200, json={"request_id": "a", "audios": ["UklGRg=="]})
        return httpx.Response(404, json={})


@pytest.fixture(scope="session")
def _fake():
    fake = FakeSarvam()
    sarvam._http = httpx.Client(transport=httpx.MockTransport(fake))
    return fake


@pytest.fixture
def fake(_fake, monkeypatch):
    _fake.reset()
    security.limiter._hits.clear()
    breaker.reset()
    monkeypatch.setattr("app.integrations.sarvam.time.sleep", lambda s: None)
    return _fake


@pytest.fixture(scope="session", autouse=True)
def schema():
    Base.metadata.create_all(engine)
    yield
    engine.dispose()


@pytest.fixture
def client(fake):
    with TestClient(app, headers={"x-saksham": "1"}) as c:
        assert c.post("/api/auth/guest").status_code == 201
        yield c


@pytest.fixture
def other(fake):
    with TestClient(app, headers={"x-saksham": "1"}) as c:
        assert c.post("/api/auth/guest").status_code == 201
        yield c


@pytest.fixture
def wait():
    def _wait(c, eid, *statuses, timeout=20):
        end = time.time() + timeout
        while time.time() < end:
            ex = c.get(f"/api/executions/{eid}").json()
            if ex["status"] in statuses:
                return ex
            time.sleep(0.03)
        raise AssertionError(f"still {ex['status']}: {ex['error_message']}")

    return _wait
