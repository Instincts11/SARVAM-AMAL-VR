# Put SAKSHAM online

The database goes on Neon, the API on Render and the website on Vercel. All three have free plans.

## 1. Database: Neon

1. Create a project at https://neon.tech. Choose the Singapore region.
2. Copy the connection string. It starts with `postgresql://` and ends with `sslmode=require`.

## 2. API: Render

1. At https://dashboard.render.com choose **New → Blueprint** and pick this repository. Render reads [`render.yaml`](../render.yaml).
2. Fill in the two values it asks for:
   - `SARVAM_API_KEY`: from https://indus.sarvam.ai/key-management
   - `DATABASE_URL`: the Neon connection string
3. Wait for the deploy to finish. The database tables are created on first start.
4. Open `https://YOUR-API.onrender.com/api/health`. It should show `"status": "ok"` and `"sarvam_configured": true`.

The free plan sleeps when nobody visits, and the first visit after that is slow. Reminders and automations also wait while it sleeps. For judging, use a paid instance or keep the health address open in an uptime monitor.

## 3. Website: Vercel

1. At https://vercel.com/new import this repository. Leave the root directory as it is.
2. Add one environment variable **before** the first deploy: `BACKEND_URL` = `https://YOUR-API.onrender.com`, with no slash at the end.
3. Deploy, open the site, choose **Try it without an account**, and speak a request.

`BACKEND_URL` is read when the site is built. If you change it, deploy again.

## Settings

| Variable | Where | Needed | Meaning |
|---|---|---|---|
| `SARVAM_API_KEY` | API | Yes | Sarvam key. Never add it to Vercel. |
| `DATABASE_URL` | API | In production | Postgres address. Without it, a local SQLite file is used. |
| `ENVIRONMENT` | API | In production | `production` turns on secure cookies and hides the API explorer |
| `SARVAM_HOURLY_CALLS_PER_USER` | API | No | Default 120 |
| `SARVAM_DAILY_CALLS_TOTAL` | API | No | Default 4000. Lower it if credits are short. |
| `VOICE_NOTES_TOTAL_DAILY` | API | No | Default 15. A 28-second note costs up to about ₹19 for each language, so this is the setting to lower first. |
| `VOICE_NOTES_PER_USER_DAILY` | API | No | Default 3 |
| `RESEARCH_TOTAL_DAILY` | API | No | Default 300 |
| `SARVAM_VOICE_API_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, `SARVAM_VOICE_APP_ID` | API | No | All four switch on live talks. See [SARVAM.md](SARVAM.md#switch-on-voice-agents). |
| `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `GRIEVANCE_NAME`, `GRIEVANCE_EMAIL`, `SARVAM_RETENTION_DAYS` | API | Before real use | Shown in the privacy notice. See [COMPLIANCE.md](COMPLIANCE.md). |
| `METRICS_TOKEN` | API | No | Lets a monitor read `/api/metrics`. More limits are in [ENGINEERING.md](ENGINEERING.md). |
| `BACKEND_URL` | Website | In production | Address of the API |

## If something is wrong

| What you see | What to do |
|---|---|
| "Sarvam is not connected on this server yet" | `SARVAM_API_KEY` is missing on Render |
| "Sarvam rejected the API key" | The key is wrong or was deleted |
| "The Sarvam credit balance is empty" | Add credits on the Sarvam dashboard |
| Every request fails on the website | `BACKEND_URL` is missing or wrong. Fix it and deploy again. |
