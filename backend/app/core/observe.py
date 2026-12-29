"""Logs, correlation ids and Prometheus metrics. Personal details are removed before anything is written."""

import contextvars
import json
import logging
import re
import time
from collections import defaultdict
from threading import Lock

request_id: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

_PRIVATE = (
    (re.compile(r"[\w.+%-]+@[\w-]+(?:\.[\w-]+)+"), "[email]"),
    (re.compile(r"(?<![\w-])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\w-])"), "[phone]"),
    (re.compile(r"(?i)\b(bearer\s+|sk[-_]|api[-_]?(?:subscription[-_])?key[\"'=:\s]+)[\w.-]{8,}"), "[secret]"),
)


def redact(text: str) -> str:
    for pattern, label in _PRIVATE:
        text = pattern.sub(label, text)
    return text


class LogFormatter(logging.Formatter):
    """One JSON object a line in production, so a log service can search by request id. Plain text locally."""

    def __init__(self, as_json: bool):
        super().__init__("%(asctime)s %(levelname)s %(name)s %(message)s")
        self.as_json = as_json

    def format(self, record: logging.LogRecord) -> str:
        if not self.as_json:
            return redact(super().format(record))
        entry = {"time": self.formatTime(record, "%Y-%m-%dT%H:%M:%S%z"), "level": record.levelname,
                 "logger": record.name, "request_id": request_id.get(), "message": redact(record.getMessage())}
        if record.exc_info:
            entry["error"] = redact(self.formatException(record.exc_info))
        return json.dumps(entry, ensure_ascii=False)


def set_up_logging(as_json: bool) -> None:
    handler = logging.StreamHandler()
    handler.setFormatter(LogFormatter(as_json))
    logging.basicConfig(level=logging.INFO, handlers=[handler])


BUCKETS = (0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60)


class Metrics:
    """Counters and latency histograms in the Prometheus text format. Prometheus works out p50, p95 and p99."""

    def __init__(self):
        self._lock = Lock()
        self._counts: dict[tuple[str, tuple], float] = defaultdict(float)
        self._times: dict[tuple[str, tuple], list[float]] = {}
        self.gauges: dict[str, object] = {}  # name -> function returning a number or {labels: number}

    def add(self, name: str, amount: float = 1, **labels) -> None:
        with self._lock:
            self._counts[name, tuple(sorted(labels.items()))] += amount

    def observe(self, name: str, seconds: float, **labels) -> None:
        with self._lock:
            row = self._times.setdefault((name, tuple(sorted(labels.items()))), [0.0] * (len(BUCKETS) + 2))
            for i, edge in enumerate(BUCKETS):
                row[i] += seconds <= edge
            row[-2] += 1
            row[-1] += seconds

    def render(self) -> str:
        with self._lock:
            counts, times = dict(self._counts), {k: list(v) for k, v in self._times.items()}
        out, seen = [], set()

        def kind(name: str, what: str) -> None:
            if name not in seen:
                seen.add(name)
                out.append(f"# TYPE {name} {what}")

        for (name, labels), value in sorted(counts.items()):
            kind(name, "counter")
            out.append(f"{name}{_labels(labels)} {value:g}")
        for (name, labels), row in sorted(times.items()):
            kind(name, "histogram")
            for edge, n in zip(BUCKETS, row, strict=False):
                out.append(f"{name}_bucket{_labels((*labels, ('le', f'{edge:g}')))} {n:g}")
            out.append(f"{name}_bucket{_labels((*labels, ('le', '+Inf')))} {row[-2]:g}")
            out.append(f"{name}_count{_labels(labels)} {row[-2]:g}")
            out.append(f"{name}_sum{_labels(labels)} {row[-1]:.6f}")
        for name, read in self.gauges.items():
            kind(name, "gauge")
            value = read()
            rows = value.items() if isinstance(value, dict) else [((), value)]
            out += [f"{name}{_labels(labels)} {n:g}" for labels, n in rows]
        return "\n".join(out) + "\n"


def _labels(pairs) -> str:
    if not pairs:
        return ""
    safe = (f'{k}="{str(v).replace(chr(92), chr(92) * 2).replace(chr(34), chr(92) + chr(34))}"' for k, v in pairs)
    return "{" + ",".join(safe) + "}"


metrics = Metrics()
started_at = time.time()
metrics.gauges["saksham_uptime_seconds"] = lambda: time.time() - started_at
