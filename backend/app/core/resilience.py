"""Protection for calls to a service that can be slow or down."""

import random
import time
from collections import defaultdict
from dataclasses import dataclass
from threading import BoundedSemaphore, Lock


@dataclass
class _Circuit:
    failures: int = 0
    opened_at: float | None = None
    probing_since: float | None = None


class Breaker:
    """After `threshold` failures in a row, stop asking for `cooldown` seconds, then let one request test it."""

    def __init__(self, threshold: int = 5, cooldown: float = 20, clock=time.monotonic):
        self.threshold, self.cooldown, self.clock = threshold, cooldown, clock
        self._all: dict[str, _Circuit] = defaultdict(_Circuit)
        self._lock = Lock()

    def allow(self, name: str) -> bool:
        with self._lock:
            c, t = self._all[name], self.clock()
            if c.opened_at is None:
                return True
            if t - c.opened_at < self.cooldown:
                return False
            # A probe that never reported back must not hold the circuit open for ever.
            if c.probing_since is not None and t - c.probing_since < 120:
                return False
            c.probing_since = t
            return True

    def success(self, name: str) -> None:
        with self._lock:
            self._all[name] = _Circuit()

    def failure(self, name: str) -> None:
        with self._lock:
            c = self._all[name]
            c.failures += 1
            if c.failures >= self.threshold:
                c.opened_at, c.probing_since = self.clock(), None

    def states(self) -> dict:
        with self._lock:
            return {(("product", n),): int(c.opened_at is not None) for n, c in self._all.items()}

    def reset(self) -> None:
        with self._lock:
            self._all.clear()


class Bulkhead:
    """At most `size` calls at once. Others wait their turn, but not for ever."""

    def __init__(self, size: int, wait: float):
        self._slots, self.wait = BoundedSemaphore(size), wait

    def enter(self) -> bool:
        return self._slots.acquire(timeout=self.wait)

    def leave(self) -> None:
        self._slots.release()


def backoff(attempt: int, retry_after: str | None = None, base: float = 0.8, cap: float = 8) -> float:
    """Exponential, with jitter so that many waiting requests do not all return at the same moment."""
    if retry_after and retry_after.isdigit():
        return min(float(retry_after), cap) + random.uniform(0, 0.3)
    full = min(cap, base * 2 ** (attempt - 1))
    return full / 2 + random.uniform(0, full / 2)
