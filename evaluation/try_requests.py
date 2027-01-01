"""Sends the four example requests to the real AI and saves what it answers.

    python evaluation/try_requests.py

It needs the LLM settings in .env or the environment, and makes two calls for each request: the
analysis and the BriefGuard check. Nothing is invented: when a call fails, the file says so.
"""

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend"))

from app.analyse import analyse  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.llm import make_extractor  # noqa: E402
from app.llm.base import AIError  # noqa: E402
from app.mistakes import find_mistakes  # noqa: E402
from app.models import Project  # noqa: E402
from app.questions import ask_next  # noqa: E402

# The same texts as the buttons on the first page, see frontend/src/lib/samples.ts.
REQUESTS = {
    "Bakery website": ("website", "Need a simple, modern bakery website in one month. Must have a menu page. Maybe online orders. No online payment."),
    "Video reel": ("video", "Make a cinematic reel quickly. Use trending music."),
    "Gym website": ("website", "need site for my gym. client can see class time and trainer. booking if possible. not too much colour pls. fast loading very important"),
    "Saree shop": ("website", "Need a website for my saree shop with 5 pages. No online payments. Customers should pay through Razorpay."),
}


def try_one(kind: str, text: str, extractor) -> dict:
    started = time.monotonic()
    try:
        project = analyse(Project(original_request=text, project_type=kind), extractor).project
        seconds = round(time.monotonic() - started, 1)
        try:
            project, problem = find_mistakes(project, extractor), ""
        except AIError as error:
            problem = str(error)
    except AIError as error:
        return {"error": str(error)}
    questions = ask_next(project).question_sets
    return {
        "analysis_seconds": seconds,
        "points": [
            {"label": f"{point.status}{', not wanted' if point.excluded else ''}", "title": point.title,
             "quote": point.evidence.quote if point.evidence else "", "reasons": point.reasons}
            for point in project.points
        ],
        "briefguard_rules": [f"{each.title}: {each.what} “{each.quote}”" for each in project.rule_warnings],
        "briefguard_ai": [f"{each.kind}: {each.message} “{each.quote}”" for each in project.mistake_check.warnings],
        "briefguard_ai_error": problem,
        "questions": [question.text for question in questions[-1].questions] if questions else [],
    }


def main() -> None:
    load_dotenv(HERE.parent / ".env")
    settings = load_settings()
    extractor = make_extractor(settings)
    if extractor is None:
        sys.exit("No AI is set up, so nothing was sent. Fill in the LLM settings first.")
    now = datetime.now(timezone.utc)
    results = {name: try_one(kind, text, extractor) for name, (kind, text) in REQUESTS.items()}
    for name, result in results.items():
        print(f"\n== {name}\n{json.dumps(result, indent=1, ensure_ascii=False)}")
    path = HERE / "results" / f"examples-{now:%Y-%m-%d-%H%M}.json"
    saved = {"date": now.isoformat(timespec="minutes"), "model": settings.llm_model, "results": results}
    path.write_text(json.dumps(saved, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nSaved in {path}")


if __name__ == "__main__":
    main()
