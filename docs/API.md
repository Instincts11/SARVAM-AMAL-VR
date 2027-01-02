# API

Every address is under the website's own origin. Run the backend locally and open http://localhost:8000/docs to try them.

- Sign-in uses the `saksham_session` httpOnly cookie, set by the `/api/auth` endpoints.
- Requests that change something need the header `x-saksham: 1`.
- Errors look like `{"detail": "A sentence you can show"}`. Form errors use `{"detail": {"message": ..., "fields": {...}}}`.
- `/api/v1/...` is the same API. Use it in your own scripts, so a later version cannot break them.
- Send an `Idempotency-Key` (8 to 100 letters, digits or dashes) with a POST to make it safe to repeat. The first answer comes back again for a day.
- Every answer has an `X-Request-Id`. A 429 or 503 has `Retry-After` when waiting helps.
- Requests that send content to Sarvam return 403 with `"code": "consent"` until the person agrees to the privacy notice.
- Asking for something that belongs to another user returns 404.

| Method | Address | Input |
|---|---|---|
| POST | `/api/auth/register` | `email`, `password`, `name`, `agreed`? |
| POST | `/api/auth/login` | `email`, `password` |
| POST | `/api/auth/guest` | `agreed`? |
| POST | `/api/me/consent` | `agreed` |
| POST | `/api/auth/logout` |  |
| GET | `/api/me` |  |
| PATCH | `/api/me` | `name`?, `profession`?, `organisation`?, `gstin`?, `address`?, `work_description`?, `preferred_language`?, `response_language`?, `timezone`?, `onboarded`?, `work_start`?, `work_end`?, `interaction_mode`?, `output_style`?, `speaking_style`?, `voice_pace`?, `common_tasks`?, `notifications`?, `retention_days`? |
| DELETE | `/api/me` |  |
| GET | `/api/me/export` |  |
| POST | `/api/auth/logout-everywhere` |  |
| GET | `/api/conversations` | `q`? |
| GET | `/api/conversations/{cid}` |  |
| PATCH | `/api/conversations/{cid}` | `title`?, `saved`? |
| DELETE | `/api/conversations/{cid}` |  |
| POST | `/api/instructions` | `text`?, `conversation_id`?, `template`?, `upload_id`?, `language`?, `private`? (`ask`, `hide` or `send`) |
| GET | `/api/executions` | `active`?, `limit`? |
| GET | `/api/executions/{eid}` |  |
| DELETE | `/api/executions/{eid}` |  |
| POST | `/api/executions/{eid}/answers` | `values` |
| POST | `/api/executions/{eid}/approve` | `skip`?, `version`?, `accept`? (compliance points to go ahead with) |
| GET | `/api/executions/{eid}/receipt` |  |
| POST | `/api/executions/{eid}/retry` |  |
| POST | `/api/executions/{eid}/cancel` |  |
| POST | `/api/executions/{eid}/suggest` | `key`, `goal`? |
| GET | `/api/executions/{eid}/events` | `after`? |
| POST | `/api/voice/transcribe` | form: `file`, `language`?, `mode`? |
| POST | `/api/voice/speak` | `text`, `language`? |
| POST | `/api/studio/voice-notes` | form: `file` (WAV, up to 30 s), `targets`, `own_voice`, `language`? |
| POST | `/api/studio/research` | `question`, `language`? |
| GET | `/api/studio` | `kind` |
| GET | `/api/studio/{jid}` |  |
| GET | `/api/studio/{jid}/audio/{code}` |  |
| DELETE | `/api/studio/{jid}` |  |
| POST | `/api/voice-agent/session` |  |
| POST | `/api/uploads` | form: `file`, `language`? |
| GET | `/api/uploads` |  |
| GET | `/api/uploads/{uid}` |  |
| DELETE | `/api/uploads/{uid}` |  |
| GET | `/api/files` | `limit`? |
| GET | `/api/files/{fid}/download` | `inline`? |
| GET | `/api/tasks` |  |
| POST | `/api/tasks` | `title`, `description`?, `category`?, `priority`?, `status`?, `due_at`?, `parent_id`? |
| PATCH | `/api/tasks/{tid}` | `title`?, `description`?, `category`?, `priority`?, `status`?, `due_at`? |
| DELETE | `/api/tasks/{tid}` |  |
| GET | `/api/overview` |  |
| GET | `/api/templates` |  |
| GET | `/api/languages` |  |
| GET | `/api/ui/{code}` |  |
| GET | `/api/automations` |  |
| POST | `/api/automations` | `name`, `trigger`, `condition`?, `action` |
| PATCH | `/api/automations/{aid}` | `enabled` |
| DELETE | `/api/automations/{aid}` |  |
| POST | `/api/automations/{aid}/run` |  |
| GET | `/api/activity` | `status`?, `tool`?, `days`?, `before`?, `limit`? |
| GET | `/api/notifications` |  |
| POST | `/api/notifications/read` |  |
| GET | `/api/sarvam` |  |
| GET | `/api/compliance` |  |
| GET | `/api/public/operator` |  |
| GET | `/api/public/demo/{code}` |  |
| GET | `/api/public/demo/{code}/audio` |  |
| GET | `/api/health` |  |
| GET | `/api/live` |  |
| GET | `/api/ready` |  |

`?` marks an optional field.

`GET /api/executions/{eid}/events` is a Server-Sent Events stream of progress for one task.
