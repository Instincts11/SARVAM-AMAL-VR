"""Measure latency and errors under load. Point it at a test server, never at the live site.

    python tests/e2e_server.py                         # in one terminal: Sarvam's replies are scripted, so it is free
    python scripts/load_test.py http://127.0.0.1:8100  # in another

Each stage keeps that many people busy at once for a few seconds, then a spike sends far more than the server allows.
"""

import asyncio
import statistics
import sys
import time
from collections import Counter

import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8100"
HEAD = {"x-saksham": "1"}


async def person(until: float, times: list[float], codes: Counter) -> None:
    async with httpx.AsyncClient(base_url=BASE, headers=HEAD, timeout=30) as c:
        await c.post("/api/auth/guest", json={"agreed": True})
        n = 0
        while time.perf_counter() < until:
            n += 1
            method, path, body = (("POST", "/api/tasks", {"title": f"Task {n}"}) if n % 5 == 0 else
                                  ("GET", ("/api/me", "/api/tasks", "/api/overview", "/api/conversations")[n % 4], None))
            began = time.perf_counter()
            r = await c.request(method, path, json=body)
            times.append((time.perf_counter() - began) * 1000)
            codes[r.status_code] += 1


async def stage(people: int, seconds: float) -> None:
    times, codes = [], Counter()
    began = time.perf_counter()
    await asyncio.gather(*(person(began + seconds, times, codes) for _ in range(people)))
    took = time.perf_counter() - began
    q = statistics.quantiles(times, n=100)
    print(f"{people:4} people  {len(times) / took:6.0f} requests/s  p50 {q[49]:6.0f} ms  p95 {q[94]:6.0f} ms  "
          f"p99 {q[98]:6.0f} ms  {dict(codes)}")


async def spike(count: int) -> None:
    async with httpx.AsyncClient(base_url=BASE, headers=HEAD, timeout=60, limits=httpx.Limits(max_connections=count)) as c:
        await c.post("/api/auth/guest", json={"agreed": True})
        got = await asyncio.gather(*(c.get("/api/overview") for _ in range(count)), return_exceptions=True)
        codes = Counter(r.status_code if isinstance(r, httpx.Response) else type(r).__name__ for r in got)
        after = await c.get("/api/ready")
        print(f"spike of {count}: {dict(codes)}; ready afterwards: {after.json()['status']}")


async def main() -> None:
    for people in (5, 20, 50):
        await stage(people, 6)
    await spike(400)


asyncio.run(main())
