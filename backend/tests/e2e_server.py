"""Test-only server for Playwright. The real app and SDK run; only Sarvam's HTTP replies are scripted.

Never use this for a demo: it does not contact Sarvam.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

import conftest  # noqa: E402
# conftest sets a throwaway database and a dummy key
import httpx
import uvicorn

from app.core.db import Base, engine
from app.integrations.sarvam import sarvam
from app.main import app


class Scripted(conftest.FakeSarvam):
    def reset(self):
        super().reset()
        self.prism_choice = "study_plan"
        self.points = [*self.points, {**self.points[0], "claim": "Registration costs ₹500."}]

    def __call__(self, request):
        import json

        if request.url.path == "/v2/chat/completions":
            said = json.loads(request.content)["messages"][1]["content"]
            chairs = "chairs" in said
            self.readings = [{
                "workflow": "quotation" if chairs else "study_plan", "reply": "",
                "title": "Office chair quotation" if chairs else "Full-stack study plan",
                "summary": "Wants a quotation for chairs." if chairs else "Wants a full-stack study plan.",
                "facts": [] if chairs else [{"key": "goal", "value": "ഫുൾ സ്റ്റാക്ക് ഡെവലപ്‌മെന്റ്", "evidence": "ഫുൾ സ്റ്റാക്ക്"}],
                "items": [{"name": "Office chair", "quantity": "20", "unit_price": "3999",
                           "evidence": "twenty office chairs"}] if chairs else []}]
        if request.url.path == "/v2/systemone":
            self.prism_choice = "quotation" if b"chairs" in request.content else "study_plan"
        if request.url.path == "/speech-to-text":
            return httpx.Response(200, json={"request_id": "s", "language_code": "ml-IN",
                                             "transcript": "എനിക്ക് ഫുൾ സ്റ്റാക്ക് പഠിക്കാൻ ഒരു സ്റ്റഡി പ്ലാൻ വേണം"})
        return super().__call__(request)


if __name__ == "__main__":
    Base.metadata.create_all(engine)
    sarvam._http = httpx.Client(transport=httpx.MockTransport(Scripted()))
    uvicorn.run(app, port=8100, log_level="warning")
