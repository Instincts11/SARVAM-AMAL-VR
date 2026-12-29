# Sarvam documentation audit

Checked against [docs.sarvam.ai](https://docs.sarvam.ai) and the official `sarvamai` Python SDK 0.1.52 on 29 December 2026. Prices are for Pay as you go, in rupees, before GST.

## What SAKSHAM uses

| Need | Model and SDK method | Input and output | Languages | Limit per minute | Price |
|---|---|---|---|---|---|
| Speech to text | `saaras:v4`, `speech_to_text.transcribe` | Audio file in; transcript, language and language probability out | 23, or `unknown` to detect | 150 | ₹0.49 a minute |
| Tidy dictation | Dictate, `dictate.transcribe` | Audio in; clean text out | 23 | 150 | ₹0.50 a minute |
| Understanding, drafting | `sarvam-105b`, `chat.completions_v2` | Messages and a strict JSON schema in; JSON out | Prompted in the user's language | 60 | ₹10 in, ₹25 out per million tokens |
| Draft review, fallback | `deepseekv4.1-flash-1017`, same method | Same | Same | See the dashboard | ₹14 in, ₹55 out per million tokens |
| Second opinion | `sarvam-prism`, `decisions.create` | State and typed questions in; choices with probabilities out | Not generative | 120 | ₹4 per million input tokens |
| Conversation, labels | `mayura:v1`, `text.translate` | Text up to 1,000 characters | 11 | See the dashboard | ₹2 per 1,000 characters |
| Long passages | `sarvam-translate:v1`, same method | Text up to 2,000 characters, formal only | 23 | See the dashboard | ₹2 per 1,000 characters |
| Voice | `bulbul:v4-flash`, `text_to_speech.convert` | Text in; base64 WAV out | 11 | 150 | ₹2 per 1,000 characters |
| Reading documents | Document AI Parse, `doc_ai.parse` | PDF or image in; a job to poll, then Markdown blocks | 23 | See the dashboard | ₹0.50 a page, 20 pages a request |

| Voice notes | Content Studio, `dubbing.create`, `start`, `get_live_status`, `get_export_status` | WAV in; a job to poll, then audio and subtitles | 12 | Our own limit is 3 a person a day | ₹40 a minute for each language |
| Research | Managed Agents REST API, agent with web search only | Question in; JSON points with quotes and addresses out | Answers in English, then translated | Our own limit is 12 an hour | Tokens of the agent's model |

SAKSHAM offers all 23 languages. Mayura and Bulbul cover 11 of them. For the other 12, Sarvam Translate does all the translation and the Listen button is hidden.

**Cowork and Managed Agents.** Cowork is Sarvam's no-code workspace for agents, and Managed Agents is the API to the same platform. An agent made through the API comes back marked `cowork_agent` as well as `managed_agent`. SAKSHAM uses the API.

## Findings that shaped the code

- **Odia has two codes.** It is `od-IN` for speech, voice and translation, but `or-IN` for Dictate and Dubbing. The service layer converts between them.
- **Bad keys return 403 on most APIs and 401 on Document AI.** Both show the same clear message.
- **402 means the credit balance is empty.** It is never retried. Only timeouts, 429, 500, 502, 503 and 504 are.
- **The SDK retries by itself.** That would hide attempts from the audit log and could start a paid document job twice, so SDK retries are off and `_call` does them, with exponential backoff, jitter and the wait Sarvam asks for. After five failures in a row a product is left alone for 20 seconds.
- **`sarvam-m` and `sarvam-30b` are removed**, and `saarika:v2.5` is deprecated. None are used.
- **Parse does not report a confidence for text.** Facts from a document therefore never count as verified. They are labelled "please check", and the user sees them before approving.
- **SDK 0.1.52 cannot read the reply to `dubbing.start`.** It expects `job_id` and the API sends `project_id`. The job does start, so that one error is ignored and the job is followed as usual.
- **A dub is "completed" before its files are ready.** SAKSHAM waits for the export status of every file.
- **Translation can change a figure.** If the digits differ after translation, the translation is discarded and the original is shown.

## The service layer

[`backend/app/integrations/sarvam.py`](../backend/app/integrations/sarvam.py) is the only file that calls Sarvam. Each call goes through one function that:

1. checks the hourly limit for the user and the daily limit for the whole site;
2. makes the request with a timeout;
3. records the product, model, purpose, status, time taken and Sarvam request ID, but never the content;
4. retries only what is safe to retry;
5. turns the failure into a sentence a person can act on.

Structured answers are requested with a strict JSON schema and validated again with Pydantic. An invalid answer is sent back once with the error, then tried on the Token Factory model.

Every request is read by both models at the same time, while Prism classifies it. The AI-free check runs on each reading separately. A proven detail from either one is kept, a figure they read differently is shown to the person as an interpretation, and Prism's vote decides if they disagree about the job.

## Settings people can change

| Setting | What it changes |
|---|---|
| How SAKSHAM talks to you | Mayura mode: `modern-colloquial`, `formal` or `code-mixed`. With `code-mixed`, Saaras uses `codemix` so English words stay in English letters. Document labels are always formal. |
| Voice speed | Bulbul `pace` |
| Reply and document language | Target language for Mayura and Bulbul |

## Status

| Part | Built | Automated tests, scripted replies | Checked with a live key |
|---|---|---|---|
| Sarvam 105B, Token Factory, Prism, Mayura, Sarvam Translate, Saaras, Bulbul | Yes | Yes | Yes, 29 December 2026 |
| Dictate, Document AI | Yes | No | Yes, 29 December 2026 |
| Content Studio, Cowork (Managed Agents) | Yes | Yes | Yes, 29 December 2026, also through the real pages in Chrome |
| Voice Agents | Yes | The server part only | **No.** It needs an agent and a key from the dashboard |

Run `scripts/check_sarvam.py` to repeat the live check with your own key.

### What the live test taught us

| We saw | We changed |
|---|---|
| In JSON schema mode 105B sometimes padded its answer with blank lines until it ran out of tokens, so one request could take 30 seconds | Stop sequences end the padding, and a second model reads in parallel |
| 105B sometimes left out a detail that was clearly said | Both readings are merged after each is checked |
| Mayura joins separate lines into one | Lists of labels go to Sarvam Translate, which keeps them apart |
| Translators read "Quotation" as words quoted from a book | The title stays in English, as Indian businesses write it |
| Everyday speech mixes Latin letters into Indian scripts | `output_script` is `spoken-form-in-native` for that style |

## Switch on Voice Agents

1. Open [Voice Agents](https://indus.sarvam.ai/samvaad) and create an agent. A prompt that works: *"You help a busy person in India say what work they need done. Ask one short question at a time: what they need, for whom, how many, what price, and by when. Never suggest a price or a date yourself. When you have enough, repeat it in one sentence and say goodbye."* Choose the languages and a voice.
2. Commit a version. The connection fails without one.
3. Create a key under **Settings → API Key**. The ordinary Sarvam API key is refused here.
4. Set these on the server and restart it. The organisation, workspace and agent IDs are on the agent's **Deploy with code** page.

```
SARVAM_VOICE_API_KEY=
SARVAM_VOICE_ORG_ID=
SARVAM_VOICE_WORKSPACE_ID=
SARVAM_VOICE_APP_ID=
```

**Talk it through** then appears at the top of Voice notes. The server asks Sarvam for a signed address, and the browser connects with that, so the key is never sent to it. Sarvam gets a code for the caller, not a name.

## Not used

- **Phone calls, WhatsApp bot:** these reach other people. SAKSHAM only acts inside the user's own account.
- **Podcast Generator, Hindi Tutor recipes:** useful examples of Bulbul and chat, but not part of this product's job.
- **Document AI Extract:** returns a confidence for each field. A good next step for reading invoices into a quotation.
