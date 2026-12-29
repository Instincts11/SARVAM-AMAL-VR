# SAKSHAM

**Your personal AI workforce.** Say what you need, in your own language. SAKSHAM asks for what is missing, shows you a plan, does the work after you approve it, and checks the result.

Built for the Sarvam Year-End Hackathon 2026, *Stop Procrastinating* track.

![SAKSHAM landing page](docs/images/landing.png)

## The problem

A shopkeeper in Kochi needs a quotation. The form is in English, the request is in Malayalam, and the paperwork waits another day. AI assistants could help, but they fill gaps with plausible guesses, and a guessed price on a quotation costs real money.

## What makes it different: evidence-locked execution

Say *"Make a quotation for twenty office chairs"*. Suppose the model answers with a price of ₹3,999.

1. The model has to quote the exact words each fact came from.
2. Plain code, with no AI in it, checks that the quote is really in what you said and that it contains the value.
3. You never said a price, so the price is dropped. Because a quotation needs one, it becomes a question, in your language.
4. Totals and GST are worked out in decimal arithmetic, never by a model.
5. The finished PDF and spreadsheet are opened again and checked before the task is marked done.

![A plan waiting for approval](docs/images/plan.png)

Every finished task keeps its full record: the request, the facts and where each came from, the steps and the checks.

![The record of a finished study plan](docs/images/record.png)

The code is in [`grounding.py`](backend/app/ai/grounding.py), and [`test_lifecycle.py`](backend/tests/test_lifecycle.py) tries to sneak an invented price and customer past it.

## What it does

Ten jobs run from request to checked result: study plan, quotation, invoice, client proposal, meeting summary, lesson plan, message or email, action plan, document, and reminder.

There is also a task board, a calendar, reminders, automations, templates and a full activity record. Every page explains itself, and automations have ready-made ideas to start from. It works in 11 languages: English, Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi and Odia. You can try it as a guest, with no sign-up.

## How Sarvam is used

| Product | Model | Job in SAKSHAM |
|---|---|---|
| Saaras | `saaras:v4` | Turns speech into text and detects the language, including mixed speech |
| Sarvam 105B | `sarvam-105b` | Reads the request into structured facts with quotes, and writes drafts |
| Sarvam Prism | `sarvam-prism` | Gives an independent second opinion, with a probability, on the request and the result |
| Token Factory | `deepseekv4.1-flash-1017` | Reads every request alongside 105B, so what one misses the other supplies; reviews each draft; stands in when 105B is overloaded |
| Mayura / Sarvam Translate | `mayura:v1`, `sarvam-translate:v1` | Mayura asks questions in the style you choose; Sarvam Translate puts the interface and document labels into your language |
| Bulbul | `bulbul:v4-flash` | Reads replies aloud, with a native voice for each language |
| Dictate | latest | Tidies long spoken notes, such as minutes |
| Document AI (Sarvam Vision) | Parse | Reads PDFs and photos. Facts found there are marked "please check" |

The app's **Sarvam** page shows the real number of calls, failures and average time for your account. See [docs/SARVAM.md](docs/SARVAM.md) for the documentation audit: limits, prices and design decisions.

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>Next.js] -->|/api, same origin| A[FastAPI]
  A --> S[Sarvam service layer<br/>limits, retries, audit log]
  S --> SV[(Sarvam APIs)]
  A --> G[Grounding<br/>no AI]
  G --> P[Plan and approval]
  P --> T[Allowlisted tools<br/>calculate, tasks, reminders, files]
  T --> V[Verification]
  A --> D[(Postgres or SQLite)]
  C[Scheduler<br/>reminders, automations] --> A
```

```mermaid
stateDiagram-v2
  [*] --> understanding
  understanding --> needs_clarification: something is missing
  needs_clarification --> awaiting_approval: you answer
  understanding --> awaiting_approval: nothing is missing
  awaiting_approval --> executing: you approve
  executing --> verifying
  verifying --> completed: every check passes
  verifying --> failed: a check fails
  failed --> executing: try again
```

| Folder | Contents |
|---|---|
| `app/`, `features/`, `components/`, `lib/` | Website: Next.js 16, React 19, TypeScript, Tailwind 4, TanStack Query, Motion |
| `backend/app/integrations/sarvam.py` | The only file that talks to Sarvam |
| `backend/app/ai/` | Understanding and grounding |
| `backend/app/execution/` | Workflows, engine, tools, calculations and file rendering |
| `backend/app/api/` | HTTP endpoints, listed in [docs/API.md](docs/API.md) |
| `backend/tests/`, `e2e/` | Backend tests and browser tests |

## Run it

You need Node 20.9 or newer, Python 3.12 or newer, and a [Sarvam API key](https://indus.sarvam.ai/key-management).

**1. Backend**

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # macOS and Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # macOS and Linux: cp .env.example .env
# put your key in .env as SARVAM_API_KEY
alembic upgrade head
uvicorn app.main:app --port 8000
```

**2. Website**, in a second terminal at the top of the repository

```bash
npm install
npm run dev
```

Open http://localhost:3000. Data goes to a local SQLite file unless you set `DATABASE_URL`.

**3. Check your key against every Sarvam product** (uses a few rupees of credit)

```bash
cd backend
python scripts/check_sarvam.py
```

To put it online, follow [docs/DEPLOY.md](docs/DEPLOY.md).

## Tests

```bash
cd backend && pip install -r requirements-dev.txt && pytest   # 65 tests
npm run lint && npm run typecheck
npm run build:e2e && npm run test:e2e                          # needs Chrome
```

The automated tests use the real Sarvam SDK but script Sarvam's HTTP replies, so they need no key and spend nothing. The plan and record pictures on this page come from those browser tests; the product screens on the website were taken from live Sarvam requests. Only `check_sarvam.py` and the running app contact Sarvam.

## Safety and privacy

- The Sarvam key stays on the server and never reaches the browser.
- The model cannot run code or SQL. It can only fill in fields for tools on a fixed list.
- Nothing is created until you approve, and nothing is ever sent to another person for you.
- Every query is limited to the signed-in user, and tests check that one user cannot reach another's work.
- Passwords are hashed with Argon2, and sessions use httpOnly cookies.
- Uploaded originals are not kept, only the text read from them. You can delete conversations, documents or your whole account.
- Questions sent from the foot of the site are stored for 90 days. Read them with `python scripts/read_queries.py`; the app does not send email.
- Hourly and daily limits protect the Sarvam credit balance on a public site.

## Known limits

- The API runs as one process. Jobs and the scheduler run inside it, so running several copies would first need a shared queue such as Redis.
- Reminders appear inside SAKSHAM. There is no email, SMS or WhatsApp delivery.
- Messages are drafted for you to copy and send yourself.
- One recording is limited to a short instruction or note, not a full meeting.
- GST uses one rate for the whole quotation. It is not tax advice.
