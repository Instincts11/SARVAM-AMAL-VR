# Engineering report

What is built, how it was tested, and what is not here. Written on 29 December 2026 after an audit of the whole codebase.

**How to read the lists**

- **Implemented and tested**: in the app, with an automated test or a measured run.
- **Implemented, not fully tested**: in the app, but no test covers it here, or only part of it is covered.
- **Partially implemented**: a useful part exists. The note says which.
- **Not implemented**: left out. The reason is at the end.

Tests run on SQLite on the development machine. GitHub Actions is set up to run the backend tests on PostgreSQL 17 too.

## What the audit found, and what changed

| Problem | Fix |
|---|---|
| **The server froze with about 15 people at once.** Requests kept a database connection after sign-in while they waited for a thread. Threads waited for connections, connections waited for threads. Found by the load test. | The connection goes back right after sign-in. See the measurements below. |
| **A task could run twice during a deploy.** A starting server resumed every unfinished task, even one the old server was still running. | A lease on each task, renewed every 22 seconds. A server that lost its lease cannot save. |
| **You could approve a plan you had not seen.** A second tab could change the figures first. | The approval names the plan version on the screen. If it changed, nothing starts. |
| **A lost answer could start a second task.** | Idempotency keys. The website sends one with each change and can safely ask again. |
| **An interrupted template lost its place.** It had no words to read again. | Recovery sends it straight back to its questions. |
| **When Sarvam was down, every request waited for the full timeout.** | A circuit breaker for each product. The stand-in model answers at once. |
| **One long queue, with no limit.** | Limits for each person and for the server, with a clear message and `Retry-After`. |

## Measured

`backend/scripts/load_test.py`, one process with SQLite and scripted Sarvam replies, on a Windows laptop. One request in five writes to the database.

| Load | Requests a second | p50 | p95 | p99 | Errors |
|---|---|---|---|---|---|
| 5 people at once | 263 | 17 ms | 31 ms | 40 ms | 0 |
| 20 people at once | 264 | 68 ms | 106 ms | 128 ms | 0 |
| 50 people at once | 171 | 241 ms | 364 ms | 404 ms | 0 |
| Spike of 400 requests | | | | | 0 |

Before the fix, the same test did not finish: requests failed after waiting 30 seconds for a connection. These numbers do not include Sarvam's own response time, and a small hosted server will be slower.

## How a request travels

1. **Gateway** ([`gateway.py`](../backend/app/core/gateway.py)): request id, `/api/v1` alias, cross-site check, load limit, size limit, idempotency, metrics and one log line.
2. **Endpoint**: sign-in, rate limit, validation, and records looked up by owner.
3. **Engine** ([`engine.py`](../backend/app/execution/engine.py)): takes the task's lease, runs each step, and saves a step's writes, its checks and its status in one transaction.
4. **Sarvam service** ([`sarvam.py`](../backend/app/integrations/sarvam.py)): credit limit, circuit breaker, a limit on calls at once, retry with backoff and jitter, and a record of tokens and prompt version.

## Status

### 1. API and backend

- **Implemented and tested:** rate limiting, request throttling, concurrent request limiting, API versioning, idempotency keys, request deduplication, request validation, request size limiting, retries, exponential backoff with jitter, circuit breakers, graceful degradation, health checks, readiness and liveness, distributed locks (task leases in the database), backpressure, connection pooling
- **Implemented, not fully tested:** timeout management
- **Partially implemented:** API gateway (a layer inside the app, not a separate service), API caching (translations and demo audio)

### 2. Security

- **Implemented and tested:** tenant isolation for each person, audit logging, redaction of emails, phone numbers and keys in logs, prompt injection protection, cross-site request protection, file upload validation, session management including sign-out everywhere, data retention
- **Implemented, not fully tested:** secrets kept in the environment, XSS protection (React escaping, no raw HTML), SQL injection protection (parameterised queries only), SSRF protection (the server never fetches an address a person supplies)
- **Partially implemented:** encryption (passwords use Argon2 and session tokens are hashed; encryption at rest and TLS come from the hosts), downloads (checked against the signed-in owner, not signed links), attribute checks (ownership and task state)
- **Not implemented:** JWT, role-based access, permission scopes, API key management

### 3. AI engineering

- **Implemented and tested:** model routing, model fallback, structured output, schema validation, tool calling from a fixed list, multi-step plans, confidence scores, hallucination detection, prompt versions, token tracking, cost tracking, guardrails, human approval, two models and a judge working together
- **Partially implemented:** dynamic tool selection (the job picks the tools), context management (profile, document and facts, with length limits), caching (exact match, not by meaning), evaluation (scripted cases and a live check of each product, without a scored dataset)
- **Not implemented:** cost-aware model choice, context compression, semantic cache, model benchmarks

### 4. Execution and reliability

- **Implemented and tested:** execution state machine, durable execution, checkpoints after each step, automatic recovery, resuming, safe retries, idempotent tools, background jobs, approval version locking, execution receipts, evidence-based verification, output validation, setting a task aside after three failed recoveries
- **Partially implemented:** dependency graph (declared and checked, but steps run in order), parallel work (many tasks at once, and models read in parallel)
- **Not implemented:** job priorities, workflow versions, replay of a finished task

### 5. Data

- **Implemented and tested:** migrations, transactions, compare-and-set updates, constraints, owner-only queries, data export, data retention
- **Implemented, not fully tested:** indexes for the busiest queries, connection pooling on PostgreSQL
- **Partially implemented:** cursor pagination (activity), search (text match in conversations), backup and point-in-time recovery (provided by Neon, to be switched on there)
- **Not implemented:** soft deletion (deleting is final, on purpose), replication, a full-text index

### 6. Performance

- **Implemented and tested:** background work, load measurement
- **Implemented, not fully tested:** code splitting, lazy loading, response compression and CDN, which come from Next.js and Vercel
- **Partially implemented:** caching (in the database, for translations and audio), async I/O (streams and the gateway)
- **Not implemented:** Redis, cache warming

### 7. Observability

- **Implemented and tested:** request ids, Prometheus metrics, latency histograms for p50, p95 and p99, error rates, queue size, Sarvam calls, tokens and cost
- **Implemented, not fully tested:** JSON logs in production
- **Partially implemented:** tracing (one id through the logs, and a full timeline for each task), usage page for each person
- **Not implemented:** OpenTelemetry, Grafana dashboards, Sentry, alerts, service level targets

### 8. Delivery

- **Implemented, not fully tested:** Docker image, GitHub Actions, a Render blueprint, separate development and production settings, migrations on deploy
- **Partially implemented:** zero-downtime deploys (leases make overlap safe; the host does the switch), rollback (from the hosts' dashboards)
- **Not implemented:** Docker Compose, a staging site, autoscaling, load balancing, secret rotation, feature flags

### 9. Testing

- **Implemented and tested:** unit, integration, end-to-end, regression, load, spike, fault injection, invented-fact and prompt injection tests
- **Partially implemented:** security (access, cross-site, uploads, limits), accessibility (labels and roles used by the browser tests)
- **Not implemented:** contract tests, chaos testing in production, a scored AI evaluation

### 10. SaaS

- **Implemented and tested:** workflow templates, automation, scheduling, event triggers, notifications, data portability, usage limits, audit trail
- **Partially implemented:** API documentation ([API.md](API.md) and `/docs` in development)
- **Not implemented:** workspaces and organisations, subscriptions, billing, webhooks, a public API with keys, a developer portal, an admin console

### 11. AI product features

- **Implemented and tested:** intelligent clarification, multilingual routing, live progress, document reading, self-check by a different model, resuming a task, web research with checked quotes, voice notes in your own voice
- **Partially tested:** live talks with a Sarvam Voice Agent. The server part is tested with scripted replies. The browser part has not been tried in a live call.
- **Partially implemented:** memory (profile and preferences you set), task inbox, adaptive planning (optional steps)
- **Not implemented:** progressive autonomy, learned preferences, complexity estimates, voice activity detection, reusable personal procedures

## Why some things are missing

- **Redis, OpenTelemetry, Sentry, Grafana.** The app runs as one process on small free hosts. The database already does the locking, and Redis would be one more thing to fail. Rate limits are kept in memory, so add Redis before running several copies.
- **Organisations, roles, billing, webhooks, admin console.** SAKSHAM is for one person at a time. An empty billing page would only look like a feature.
- **Progressive autonomy.** The product's promise is that nothing happens until you approve.

## Operating it

| Address | Use |
|---|---|
| `/api/live` | The process answers. Restart it if this fails. |
| `/api/ready` | The database and scheduler work. Returns 503 if not. |
| `/api/metrics` | Prometheus format. In production, set `METRICS_TOKEN` and send it as a bearer token. Without it the address is hidden. |

| Setting | Default | Meaning |
|---|---|---|
| `MAX_REQUESTS_AT_ONCE` | 200 | More than this get 503 with `Retry-After` |
| `MAX_SARVAM_CALLS_AT_ONCE` | 12 | Others wait up to 30 seconds |
| `MAX_JOBS_WAITING` | 60 | Unfinished jobs for the whole server |
| `MAX_JOBS_PER_USER` | 5 | Running tasks for one person |
| `MAX_JSON_BYTES` | 256000 | Largest request that is not a file |
| `METRICS_TOKEN` | empty | Protects `/api/metrics` |
