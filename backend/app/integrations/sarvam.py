"""The only module that talks to Sarvam.

Every request goes through `_call`, which enforces credit limits, retries only what is
safe to retry, and writes one IntegrationEvent per outcome. If a row says a product was
used, a request really went to it.
"""

import base64
import hashlib
import json
import logging
import threading
import time
import uuid
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import timedelta
from types import SimpleNamespace
from typing import Any, TypeVar
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import httpx
from pydantic import BaseModel, ValidationError
from sarvamai import SarvamAI
from sarvamai.core.api_error import ApiError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from ..core.config import get_settings
from ..core.db import SessionLocal
from ..core.observe import metrics, redact
from ..core.resilience import Breaker, Bulkhead, backoff
from ..languages import DICTATE_CODES, LANGUAGES, VOICED, language_name
from ..models import IntegrationEvent, SarvamCache, UserPreferences, now

log = logging.getLogger("saksham.sarvam")
T = TypeVar("T")
M = TypeVar("M", bound=BaseModel)

CHAT, REVIEW, PRISM = "Sarvam 105B", "Token Factory", "Sarvam Prism"
STT, TTS, DICTATE = "Saaras", "Bulbul", "Dictate"
TRANSLATE, DOCS = "Mayura / Sarvam Translate", "Document AI"
STUDIO, AGENTS, VOICE = "Content Studio", "Cowork", "Voice Agents"
# Agents made in Cowork and through the Managed Agents API live on the same platform. This is its address.
AGENT_HOST = "https://chat.sarvamclaw.sarvam.ai"
VOICE_HOST = "https://apps.sarvam.ai/api/app-runtime"
DUB_PRICE_PER_MINUTE = 40

# The SDK retries on its own by default. Those attempts would be missing from the audit trail and could
# start a paid job twice, so `_call` is the only place that retries.
NO_SDK_RETRY = {"max_retries": 0}
RUNAWAY = ["\n    \n", "\n  \n", "\n \n", "\n\n\n"]
COMPACT = "\n\nReply with compact JSON on a single line."
RETRYABLE = {429, 500, 502, 503, 504}
# Rupees, from docs/SARVAM.md: per million tokens in and out, or per 1,000 characters.
TOKEN_PRICE = {CHAT: (10, 25), REVIEW: (14, 55), PRISM: (4, 0)}
TEXT_PRICE = {TRANSLATE: 2, TTS: 2}

breaker = Breaker()
metrics.gauges["saksham_sarvam_circuit_open"] = breaker.states


class SarvamError(Exception):
    """Carries a message that is safe and useful to show to a person."""

    def __init__(self, message: str, code: str = "sarvam_error", retryable: bool = False):
        super().__init__(message)
        self.message, self.code, self.retryable = message, code, retryable


@dataclass(frozen=True)
class CallContext:
    user_id: uuid.UUID | None = None
    execution_id: uuid.UUID | None = None


class Transcript(BaseModel):
    """What Saaras or Dictate reported. `confidence` is about the language and is only set when it was detected."""

    text: str
    language: str
    confidence: float | None = None


def cache_put(key: str, **values) -> None:
    """Two people can need the same translation at once. Whoever is second already has the answer."""
    with SessionLocal() as db:
        db.add(SarvamCache(key=key, **values))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()


def _speaking_style(ctx: "CallContext") -> str:
    if not ctx.user_id:
        return "modern-colloquial"
    with SessionLocal() as db:
        return db.scalar(select(UserPreferences.speaking_style).where(
            UserPreferences.user_id == ctx.user_id)) or "modern-colloquial"


def _explain(status: int | None) -> SarvamError:
    if status in (401, 403):
        return SarvamError("Sarvam rejected the API key. Check SARVAM_API_KEY on the server.", "auth")
    if status == 402:
        return SarvamError("The Sarvam credit balance is empty.", "credits")
    if status == 429:
        return SarvamError("Sarvam is busy right now. Wait a few seconds and try again.", "rate_limit", True)
    if status in (400, 413, 422):
        return SarvamError("Sarvam could not accept this input.", "invalid_input")
    if status is None:
        return SarvamError("Sarvam did not answer in time. Your work so far is saved.", "timeout", True)
    return SarvamError("Sarvam had a temporary problem. Your work so far is saved.", "unavailable", True)


def strict_schema(model: type[BaseModel]) -> dict:
    """Pydantic schema → the closed, reference-free form strict structured output needs."""
    schema = model.model_json_schema()
    defs = schema.pop("$defs", {})

    def close(node: Any) -> Any:
        if isinstance(node, list):
            return [close(n) for n in node]
        if not isinstance(node, dict):
            return node
        if "$ref" in node:
            return close(defs[node["$ref"].split("/")[-1]])
        # `title` and `default` are annotations here, but `title` can also be a field name.
        out = {
            k: ({name: close(sub) for name, sub in v.items()} if k == "properties" else close(v))
            for k, v in node.items()
            if not (k in ("title", "default") and not isinstance(v, dict))
        }
        if out.get("type") == "object" and "properties" in out:
            out["additionalProperties"] = False
            out["required"] = list(out["properties"])
        return out

    return close(schema)


class SarvamService:
    def __init__(self, http_client: httpx.Client | None = None):
        self._http = http_client
        self._client: SarvamAI | None = None
        self._plain: httpx.Client | None = None
        self._agent_id: str | None = None
        self._agent_lock = threading.Lock()
        self._slots = Bulkhead(get_settings().max_sarvam_calls_at_once, wait=30)

    @property
    def configured(self) -> bool:
        return bool(get_settings().sarvam_api_key)

    @property
    def client(self) -> SarvamAI:
        if not self.configured:
            raise SarvamError(
                "Sarvam is not connected on this server yet. Add SARVAM_API_KEY to turn on "
                "voice and language understanding.",
                "not_configured",
            )
        if self._client is None:
            s = get_settings()
            self._client = SarvamAI(
                api_subscription_key=s.sarvam_api_key,
                timeout=s.sarvam_timeout_seconds,
                httpx_client=self._http,
            )
        return self._client

    # ---- plumbing -------------------------------------------------------------

    def _check_budget(self, ctx: CallContext) -> None:
        s = get_settings()
        with SessionLocal() as db:
            count = select(func.count()).select_from(IntegrationEvent)
            if ctx.user_id:
                used = db.scalar(
                    count.where(
                        IntegrationEvent.user_id == ctx.user_id,
                        IntegrationEvent.created_at > now() - timedelta(hours=1),
                    )
                )
                if used >= s.sarvam_hourly_calls_per_user:
                    raise SarvamError("You have reached the hourly limit for AI requests.", "budget")
            total = db.scalar(count.where(IntegrationEvent.created_at > now() - timedelta(days=1)))
            if total >= s.sarvam_daily_calls_total:
                raise SarvamError("SAKSHAM has reached today's limit for AI requests.", "budget")

    def _record(self, ctx, product, model, purpose, status, started, http_status=None, request_id=None, error=None,
                usage=None, characters=0, prompt=None, cost=None):
        seconds = time.perf_counter() - started
        tokens_in = getattr(usage, "prompt_tokens", None) or getattr(usage, "input_tokens", None)
        tokens_out = getattr(usage, "completion_tokens", None) or getattr(usage, "output_tokens", None)
        cost = cost if status == "ok" else None
        if product in TOKEN_PRICE and tokens_in is not None:
            price_in, price_out = TOKEN_PRICE[product]
            cost = (tokens_in * price_in + (tokens_out or 0) * price_out) / 1_000_000
        elif product in TEXT_PRICE and characters and status == "ok":
            cost = characters * TEXT_PRICE[product] / 1000
        metrics.add("saksham_sarvam_calls_total", product=product, status=status)
        metrics.observe("saksham_sarvam_seconds", seconds, product=product)
        metrics.add("saksham_sarvam_tokens_total", (tokens_in or 0) + (tokens_out or 0), product=product)
        metrics.add("saksham_sarvam_cost_inr_total", cost or 0, product=product)
        with SessionLocal() as db:
            db.add(
                IntegrationEvent(
                    user_id=ctx.user_id,
                    execution_id=ctx.execution_id,
                    product=product,
                    model=model,
                    purpose=purpose,
                    status=status,
                    http_status=http_status,
                    latency_ms=round(seconds * 1000, 1),
                    request_id=request_id,
                    error=redact(error)[:300] if error else None,
                    input_tokens=tokens_in,
                    output_tokens=tokens_out,
                    cost_inr=cost,
                    prompt_version=prompt,
                )
            )
            db.commit()

    def _call(self, ctx: CallContext, product: str, model: str, purpose: str, fn: Callable[[SarvamAI], T],
              attempts: int = 3, characters: int = 0, prompt: str | None = None, cost: float | None = None) -> T:
        client = self.client
        self._check_budget(ctx)
        for attempt in range(1, attempts + 1):
            if not breaker.allow(product):
                # It has just failed several times. Answer at once so the caller can use its stand-in.
                raise SarvamError(f"{product} is not answering right now. Your work so far is saved.",
                                  "unavailable", True)
            if not self._slots.enter():
                raise SarvamError("SAKSHAM is very busy. Wait a few seconds and try again.", "rate_limit", True)
            started = time.perf_counter()
            status: int | None = None
            wait_hint = None
            try:
                result = fn(client)
                request_id = getattr(result, "request_id", None) or getattr(result, "id", None) \
                    or getattr(result, "job_id", None)
                breaker.success(product)
                self._record(ctx, product, model, purpose, "ok", started, 200, request_id,
                             usage=getattr(result, "usage", None), characters=characters, prompt=prompt,
                             cost=cost)
                return result
            except ApiError as exc:
                status = exc.status_code
                request_id = (exc.headers or {}).get("x-request-id")
                wait_hint = (exc.headers or {}).get("retry-after")
                self._record(ctx, product, model, purpose, "error", started, status, request_id, str(exc.body))
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                self._record(ctx, product, model, purpose, "error", started, None, None, type(exc).__name__)
            finally:
                self._slots.leave()
            if status is None or status >= 500:
                breaker.failure(product)
            else:
                breaker.success(product)  # it answered, even if the answer was no
            problem = _explain(status)
            log.warning("sarvam call failed product=%s purpose=%s http=%s attempt=%s",
                        product, purpose, status, attempt)
            if attempt == attempts or not (status is None or status in RETRYABLE):
                raise problem
            time.sleep(backoff(attempt, wait_hint))
        raise AssertionError("unreachable")

    # ---- language models --------------------------------------------------------

    def structured(self, ctx: CallContext, purpose: str, system: str, user: str, schema: type[M],
                   max_tokens: int = 4000, reviewer: bool = False, once: bool = False,
                   used: list[str] | None = None) -> M:
        """Schema-constrained output, validated again here because the model is not trusted.

        `reviewer=True` runs on a Token Factory open-weight model, so drafts are checked by
        a different model from the one that wrote them. The same model is the stand-in if
        Sarvam 105B is overloaded or returns something invalid twice. `once=True` skips the
        second try and the stand-in, for callers that already have another reader.
        `used` receives the product that really answered, so credit is never given to the wrong model.
        """
        s = get_settings()
        response_format = {
            "type": "json_schema",
            "json_schema": {"name": schema.__name__, "strict": True, "schema": strict_schema(schema)},
        }
        main = (CHAT, s.sarvam_chat_model, "low")
        other = (REVIEW, s.sarvam_review_model, "none")
        route = [other] if reviewer else [main] if once else [main, main, other]
        problem: SarvamError | None = None
        hint = ""
        version = hashlib.sha256(system.encode()).hexdigest()[:12]
        for product, model, effort in route:
            try:
                reply = self._call(
                    ctx, product, model, purpose,
                    lambda c: c.chat.completions_v2(
                        model=model,
                        messages=[
                            {"role": "system", "content": system + COMPACT},
                            {"role": "user", "content": user + hint},
                        ],
                        temperature=0.2,
                        max_tokens=max_tokens,
                        # In schema mode the model sometimes pads with blank lines until it runs out of
                        # tokens. Valid JSON escapes newlines inside text, so this never cuts a good answer.
                        stop=RUNAWAY,
                        reasoning_effort=effort,
                        response_format=response_format,
                        request_options=NO_SDK_RETRY,
                    ),
                    attempts=2, prompt=version,
                )
                answer = schema.model_validate(json.loads(reply.choices[0].message.content or ""))
                if used is not None:
                    used[:] = [product]
                return answer
            except (ValidationError, json.JSONDecodeError) as exc:
                log.warning("invalid structured output purpose=%s model=%s", purpose, model)
                problem = SarvamError("Sarvam returned an answer SAKSHAM could not use. Try again.",
                                      "invalid_output", True)
                hint = f"\n\nYour previous reply was rejected by validation: {str(exc)[:400]}"
            except SarvamError as exc:
                if not exc.retryable:
                    raise
                problem = exc
        raise problem or SarvamError("Sarvam is unavailable.")

    def decide(self, ctx: CallContext, purpose: str, state: Any, questions: dict[str, dict]) -> dict[str, dict]:
        """Sarvam Prism: typed answers with calibrated probabilities. It cannot generate text."""
        reply = self._call(
            ctx, PRISM, "sarvam-prism", purpose,
            lambda c: c.decisions.create(model="sarvam-prism", state=state, questions=questions,
                                         request_options=NO_SDK_RETRY),
            attempts=2,
        )
        return {
            key: (a if isinstance(a, dict) else a.model_dump()) for key, a in reply.answers.items()
        }

    # ---- speech -------------------------------------------------------------------

    def transcribe(self, ctx: CallContext, audio: bytes, mime: str, language: str) -> Transcript:
        # "codemix" keeps English words such as "quotation" in English letters.
        mode = "codemix" if _speaking_style(ctx) == "code-mixed" else "transcribe"
        r = self._call(
            ctx, STT, "saaras:v4", "Voice instruction",
            lambda c: c.speech_to_text.transcribe(
                file=("speech." + _ext(mime), audio, mime),
                model="saaras:v4",
                mode=mode,
                language_code=language if language in LANGUAGES else "unknown",
                request_options=NO_SDK_RETRY,
            ),
            attempts=2,
        )
        detected = r.language_code or (language if language in LANGUAGES else "en-IN")
        return Transcript(text=r.transcript.strip(), language=detected, confidence=r.language_probability)

    def dictate(self, ctx: CallContext, audio: bytes, mime: str, language: str) -> Transcript:
        """Long notes: Dictate removes fillers and false starts but keeps what was said."""
        kwargs = {}
        if language in LANGUAGES:
            kwargs["language_code"] = DICTATE_CODES.get(language, language)
        r = self._call(
            ctx, DICTATE, "dictate", "Dictated notes",
            lambda c: c.dictate.transcribe(
                file=("notes." + _ext(mime), audio, mime), style={"preset": "clean"},
                request_options=NO_SDK_RETRY, **kwargs
            ),
            attempts=2,
        )
        detected = r.language_code or language
        return Transcript(text=r.text.strip(), language={"or-IN": "od-IN"}.get(detected, detected))

    def speak(self, ctx: CallContext, text: str, language: str, pace: float = 1.0) -> bytes:
        voice = LANGUAGES.get(language, ("", "", None))[2]
        if not voice:
            raise SarvamError(f"Bulbul has no voice for {language_name(language)} yet.", "unsupported_language")
        r = self._call(
            ctx, TTS, "bulbul:v4-flash", "Spoken reply",
            lambda c: c.text_to_speech.convert(
                text=text[:2400], language_code=language, speaker=voice, model="bulbul:v4-flash",
                pace=pace, enable_preprocessing=True, request_options=NO_SDK_RETRY,
            ),
            attempts=2, characters=len(text[:2400]),
        )
        return base64.b64decode("".join(r.audios))

    # ---- translation ----------------------------------------------------------------

    def translate(self, ctx: CallContext, text: str, target: str, source: str = "en-IN",
                  purpose: str = "Translate reply", formal: bool = False, lines: bool = False) -> str:
        """Translate, but never let a figure change. A translation that alters digits is discarded."""
        if target == source or not text.strip():
            return text
        style = "formal" if formal else _speaking_style(ctx)
        # Mayura writes the way people speak but takes 1,000 characters and joins lines together.
        # It covers eleven languages. Sarvam Translate covers all twenty-three.
        short = len(text) <= 950 and not lines and {source, target} <= VOICED
        model = "mayura:v1" if short else "sarvam-translate:v1"
        native = model == "mayura:v1" and style == "modern-colloquial"
        key = hashlib.sha256(f"{model}|{style}{'|native' if native else ''}|{source}|{target}|{text}".encode()).hexdigest()
        with SessionLocal() as db:
            if (hit := db.get(SarvamCache, key)) and hit.text:
                return hit.text
        r = self._call(
            ctx, TRANSLATE, model, purpose,
            lambda c: c.text.translate(
                input=text[:1950], source_language_code=source, target_language_code=target, model=model,
                mode=style if model == "mayura:v1" else "formal",
                # Everyday speech borrows English words. Write them in the person's own script.
                **({"output_script": "spoken-form-in-native"} if native else {}),
                numerals_format="international", request_options=NO_SDK_RETRY,
            ),
            attempts=2, characters=len(text[:1950]),
        )
        from ..ai.grounding import numbers_in  # local import: grounding has no Sarvam dependency

        if numbers_in(r.translated_text) != numbers_in(text):
            log.warning("translation changed a figure; keeping the source text target=%s", target)
            return text
        cache_put(key, text=r.translated_text)
        return r.translated_text

    def try_translate(self, ctx: CallContext, text: str, target: str, **kw) -> str:
        """For interface text, English is an honest fallback."""
        try:
            return self.translate(ctx, text, target, **kw)
        except SarvamError:
            return text

    def translate_lines(self, ctx: CallContext, texts: list[str], target: str, purpose: str) -> dict[str, str]:
        """Many short texts in few requests. When lines come back merged, the batch is halved and sent again."""
        out = {t: t for t in texts}
        if target == "en-IN" or not self.configured:
            return out
        batches: list[list[str]] = [[]]
        for text in out:
            if batches[-1] and sum(map(len, batches[-1])) + len(batches[-1]) + len(text) > 1800:
                batches.append([])
            batches[-1].append(text)

        def lines(batch: list[str]) -> dict[str, str]:
            reply = self.try_translate(ctx, "\n".join(batch), target, purpose=purpose, formal=True, lines=True)
            got = [x.strip() for x in reply.split("\n") if x.strip()]
            if len(got) == len(batch):
                # Labels sometimes come back as sentences. Drop a full stop the English did not have.
                return {a: b if a[-1] in ".!?:…" else b.rstrip(".।") for a, b in zip(batch, got, strict=True)}
            half = len(batch) // 2
            return lines(batch[:half]) | lines(batch[half:]) if half else {}

        with ThreadPoolExecutor(3) as pool:
            for done in pool.map(lines, batches):
                out |= done
        return out

    # ---- documents --------------------------------------------------------------------

    def read_document(self, ctx: CallContext, filename: str, content: bytes, mime: str, language: str) -> str:
        job = self._call(
            ctx, DOCS, "doc-ai/parse", "Read uploaded document",
            lambda c: c.doc_ai.parse(file=[(filename, content, mime)], language=language, output_format="md",
                                     request_options=NO_SDK_RETRY),
            attempts=1,  # a retry could start, and bill, a second job
        )
        deadline = time.monotonic() + 150
        while time.monotonic() < deadline:
            time.sleep(2.5)
            try:
                status = self.client.doc_ai.get_status(job_id=job.job_id).status
            except (ApiError, httpx.HTTPError):
                continue
            if status in ("failed", "rejected"):
                raise SarvamError("Document AI could not read this file.", "document_failed")
            if status in ("completed", "partially_completed"):
                r = self._call(ctx, DOCS, "doc-ai/parse", "Fetch document text",
                               lambda c: c.doc_ai.get_results(job_id=job.job_id, request_options=NO_SDK_RETRY))
                blocks = [b.text for d in r.documents or [] for p in d.pages or [] for b in p.blocks or [] if b.text]
                return "\n".join(blocks)
        raise SarvamError("Reading the document took too long. Try a shorter file.", "timeout", True)

    # ---- products without a method in the SDK ------------------------------------------

    def _rest(self, method: str, url: str, headers: dict[str, str], body: dict | None = None) -> dict:
        if self._plain is None:
            self._plain = self._http or httpx.Client(timeout=get_settings().sarvam_timeout_seconds)
        r = self._plain.request(method, url, headers=headers, json=body)
        if r.status_code >= 400:
            raise ApiError(status_code=r.status_code, headers=dict(r.headers), body=r.text[:300])
        return r.json() if r.content else {}

    def download(self, url: str) -> bytes:
        """A signed link from Sarvam. The link is the permission, so no key is sent with it."""
        if urlsplit(url).scheme != "https":
            raise SarvamError("Sarvam sent a link SAKSHAM cannot use.", "invalid_output")
        if self._plain is None:
            self._plain = self._http or httpx.Client(timeout=get_settings().sarvam_timeout_seconds)
        try:
            r = self._plain.get(url)
            r.raise_for_status()
        except httpx.HTTPError:
            raise SarvamError("The audio could not be fetched. Try again.", "unavailable", True) from None
        return r.content

    # ---- Content Studio: the same words, in the same voice, in another language ----------

    def dub_start(self, ctx: CallContext, wav: bytes, source: str | None, targets: list[str], seconds: float) -> str:
        def run(c: SarvamAI):
            try:
                job = c.dubbing.create(
                    source_language_code=DICTATE_CODES.get(source, source) if source else "auto",
                    target_language_codes=[DICTATE_CODES.get(t, t) for t in targets],
                    export_options=["audio", "srt"], voice_cloning=True, num_speakers=1,
                    job_name="SAKSHAM voice note", request_options=NO_SDK_RETRY).data
            except ValidationError as exc:
                raise ApiError(status_code=502, headers={}, body="unexpected reply") from exc
            if self._plain is None:
                self._plain = self._http or httpx.Client(timeout=get_settings().sarvam_timeout_seconds)
            sent = self._plain.put(job.upload_url, content=wav,
                                   headers={"content-type": "audio/wav", "x-ms-blob-type": "BlockBlob"})
            if sent.status_code >= 400:
                raise ApiError(status_code=sent.status_code, headers={}, body="upload refused")
            try:
                c.dubbing.start(job_id=job.job_id, request_options=NO_SDK_RETRY)
            except ValidationError:
                pass  # It did start. SDK 0.1.52 expects `job_id` in the reply, and the API sends `project_id`.
            return job

        # One attempt: trying again could start, and bill, a second job.
        return self._call(ctx, STUDIO, "dubbing", "Voice note in your own voice", run, attempts=1,
                          cost=seconds * len(targets) * DUB_PRICE_PER_MINUTE / 60).job_id

    def dub_status(self, job_id: str) -> tuple[str, int, str | None]:
        try:
            d = self.client.dubbing.get_live_status(job_id=job_id, request_options=NO_SDK_RETRY).data
        except (ApiError, httpx.HTTPError):
            raise SarvamError("Content Studio did not answer.", "unavailable", True) from None
        return d.status, int(d.progress or 0), d.error_message

    def dub_files(self, job_id: str) -> dict[tuple[str, str], dict]:
        """(language, "audio" or "srt") -> its state and a fresh signed link."""
        try:
            d = self.client.dubbing.get_export_status(job_id=job_id, limit=100, request_options=NO_SDK_RETRY).data
        except (ApiError, httpx.HTTPError):
            raise SarvamError("Content Studio did not answer.", "unavailable", True) from None
        back = {v: k for k, v in DICTATE_CODES.items()}
        return {(back.get(e.target_language, e.target_language), e.export_type):
                {"status": e.status, "url": e.download_url} for e in d.exports or []}

    # ---- Cowork: an agent that Sarvam hosts, with web search and nothing else -------------

    @property
    def _agent_headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {get_settings().sarvam_api_key}", "X-Panja-Origin": "managed_agents"}

    def _agent(self, method: str, path: str, body: dict | None = None) -> dict:
        return self._rest(method, AGENT_HOST + path, self._agent_headers, body)

    def _researcher(self) -> str:
        """The agent is made once for the whole account. Its name changes when its instructions do."""
        from ..ai.research import INSTRUCTIONS, SCHEMA  # local import: that file has no Sarvam dependency

        with self._agent_lock:
            if self._agent_id:
                return self._agent_id
            off = ("sandbox", "code_mode", "todo", "schedules", "clarify", "subagents")
            settings = {"version": 1, "output_schema": SCHEMA, "temperature": 0.1,
                        "limits": {"max_turns": 6, "max_tool_calls_per_turn": 4, "max_tokens_per_turn": 120_000},
                        "builtin_tools": {"web_search": True} | dict.fromkeys(off, False)}
            mark = hashlib.sha256(json.dumps([INSTRUCTIONS, settings], sort_keys=True).encode()).hexdigest()[:10]
            name = f"saksham-research-{mark}"
            known = self._agent("GET", "/v2/agents?limit=100").get("data") or []
            agent = next((a for a in known if a.get("name") == name), None)
            if agent is None:
                agent = self._agent("POST", "/v2/agents", {"name": name, "instructions": INSTRUCTIONS,
                                                           "settings": settings})
            if not agent.get("liveVersion"):
                version = self._agent("POST", f"/v2/agents/{agent['id']}/versions", {"note": "SAKSHAM"})["version"]
                self._agent("POST", f"/v2/agents/{agent['id']}/deploy", {"version": version})
            self._agent_id = agent["id"]
            return self._agent_id

    def research_start(self, ctx: CallContext, question: str) -> str:
        def run(_: SarvamAI):
            agent = self._researcher()
            try:
                session = self._agent("POST", "/v1/conversations", {"agentId": agent})["id"]
                turn = self._agent("POST", "/v1/responses", {
                    "id": session, "agentId": agent, "stream": False,
                    "message": {"id": str(uuid.uuid4()), "role": "user", "parts": [{"type": "text", "text": question}]}})
            except ApiError as exc:
                if exc.status_code in (403, 404, 409):
                    self._agent_id = None  # somebody removed or paused it: look again next time
                raise
            return SimpleNamespace(id=f"{session}:{turn['responseId']}")

        return self._call(ctx, AGENTS, "managed-agent", "Research question", run, attempts=2).id

    def research_result(self, ctx: CallContext, turn: str) -> dict | None:
        """None while the agent is still working."""
        session, response = turn.split(":")
        path = f"/v1/conversations/{session}/responses/{response}"
        try:
            state = self._agent("GET", path + "/status")
        except (ApiError, httpx.HTTPError):
            raise SarvamError("The research agent did not answer.", "unavailable", True) from None
        if state.get("status") in ("in_progress", "queued"):
            return None
        if state.get("status") != "completed":
            raise SarvamError("The research agent could not finish this question. Try asking it another way.",
                              "agent_failed")
        used = state.get("usage") or {}
        return self._call(
            ctx, AGENTS, "managed-agent", "Research answer",
            lambda _: SimpleNamespace(id=response, data=self._agent("GET", path), usage=SimpleNamespace(
                input_tokens=used.get("inputTokens"), output_tokens=used.get("outputTokens"))),
            attempts=2).data

    def research_forget(self, turn: str) -> None:
        """The answer is saved here, so Sarvam does not need to keep the question."""
        try:
            self._agent("DELETE", f"/v1/conversations/{turn.split(':')[0]}")
        except (ApiError, httpx.HTTPError):
            log.warning("a finished research session could not be deleted")

    # ---- Voice Agents: a live talk ---------------------------------------------------------

    @property
    def voice_configured(self) -> bool:
        s = get_settings()
        return self.configured and all((s.sarvam_voice_api_key, s.sarvam_voice_org_id, s.sarvam_voice_workspace_id,
                                        s.sarvam_voice_app_id))

    def voice_session(self, ctx: CallContext, caller: str) -> str:
        """The same signed address the official SDK asks for. It carries no key, so a browser may use it."""
        if not self.voice_configured:
            raise SarvamError("Live talk is not set up on this server.", "not_configured")
        s = get_settings()
        path = (f"{VOICE_HOST}/orgs/{s.sarvam_voice_org_id}/workspaces/{s.sarvam_voice_workspace_id}"
                f"/apps/{s.sarvam_voice_app_id}/url?interaction_type=call")
        reply = self._call(
            ctx, VOICE, "voice-agent", "Live talk",
            lambda _: SimpleNamespace(data=(d := self._rest("GET", path, {"X-API-Key": s.sarvam_voice_api_key})),
                                      id=d.get("reference_id")), attempts=2).data
        url = urlsplit(reply["url"])
        if url.scheme != "wss":
            raise SarvamError("Sarvam sent a link SAKSHAM cannot use.", "invalid_output")
        extra = {"user_identifier": caller, "user_identifier_type": "custom", "sample_rate": "16000",
                 "interaction_type": "call"}
        return urlunsplit(url._replace(query=urlencode(dict(parse_qsl(url.query)) | extra)))


def _ext(mime: str) -> str:
    return {"audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg", "audio/mpeg": "mp3",
            "audio/wav": "wav", "audio/x-wav": "wav"}.get(mime, "webm")


sarvam = SarvamService()
