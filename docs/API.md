# API

Every address is under the website's own origin. Run the backend locally and open http://localhost:8000/docs to try them.

- Sign-in uses the `saksham_session` httpOnly cookie, set by the `/api/auth` endpoints.
- Requests that change something need the header `x-saksham: 1`.
- Errors look like `{"detail": "A sentence you can show"}`. Form errors use `{"detail": {"message": ..., "fields": {...}}}`.
- Asking for something that belongs to another user returns 404.

| Method | Address | Input |
|---|---|---|
| POST | `/api/auth/register` | `email`, `password`, `name` |
| POST | `/api/auth/login` | `email`, `password` |
| POST | `/api/auth/guest` |  |
| POST | `/api/auth/logout` |  |
| GET | `/api/me` |  |
| PATCH | `/api/me` | `name`?, `profession`?, `organisation`?, `work_description`?, `preferred_language`?, `response_language`?, `timezone`?, `onboarded`?, `work_start`?, `work_end`?, `interaction_mode`?, `output_style`?, `speaking_style`?, `voice_pace`?, `common_tasks`?, `notifications`?, `retention_days`? |
| DELETE | `/api/me` |  |
| GET | `/api/conversations` | `q`? |
| GET | `/api/conversations/{cid}` |  |
| PATCH | `/api/conversations/{cid}` | `title`?, `saved`? |
| DELETE | `/api/conversations/{cid}` |  |
| POST | `/api/instructions` | `text`?, `conversation_id`?, `template`?, `upload_id`?, `language`? |
| GET | `/api/executions` | `active`?, `limit`? |
| GET | `/api/executions/{eid}` |  |
| POST | `/api/executions/{eid}/answers` | `values` |
| POST | `/api/executions/{eid}/approve` | `skip`? |
| POST | `/api/executions/{eid}/retry` |  |
| POST | `/api/executions/{eid}/cancel` |  |
| POST | `/api/executions/{eid}/suggest` | `key`, `goal`? |
| GET | `/api/executions/{eid}/events` | `after`? |
| POST | `/api/voice/transcribe` | form: `file`, `language`?, `mode`? |
| POST | `/api/voice/speak` | `text`, `language`? |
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
| GET | `/api/public/demo/{code}` |  |
| GET | `/api/public/demo/{code}/audio` |  |
| GET | `/api/health` |  |

`?` marks an optional field.

`GET /api/executions/{eid}/events` is a Server-Sent Events stream of progress for one task.
