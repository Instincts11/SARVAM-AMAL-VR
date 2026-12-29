# SAKSHAM

**Your personal AI workforce.** Say what you need in your own language. SAKSHAM asks for what is missing, shows you a plan, does the work, and checks the result.

Built for the Sarvam Year-End Hackathon 2026, *Stop Procrastinating* track.

> **Status: in progress.** The grounding core, workflow definitions, Sarvam service layer and document renderers are in place and tested. The execution engine, API and interface are being built next.

## The idea: evidence-locked execution

Assistants tend to fill gaps with plausible guesses. A guessed price on a quotation costs someone money.

In SAKSHAM, the language model must quote the exact words each fact came from. Plain code, with no AI in it, checks that the quote is really in what you said. Facts that fail the check are dropped, and a dropped fact that is needed becomes a question.

See [`grounding.py`](backend/app/ai/grounding.py) and [`test_workflows.py`](backend/tests/test_workflows.py).

## Run the backend tests

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS and Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
pytest
```
