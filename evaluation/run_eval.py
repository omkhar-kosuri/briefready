"""Compares BriefReady with a plain chatbot on the 20 requests in requests.json.

    python evaluation/run_eval.py             checks our rules only: no AI, free
    python evaluation/run_eval.py --ai        says what the AI comparison would do and cost
    python evaluation/run_eval.py --ai --run  runs it: 40 or more AI calls, which may cost money

Both sides use the same model, the same settings and the same scoring. The real answers are
saved in evaluation/results, including failures.
"""

import argparse
import json
import re
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend"))

from app.analyse import analyse  # noqa: E402
from app.config import load_settings  # noqa: E402
from app.conflicts import numbers_in  # noqa: E402
from app.llm import make_extractor  # noqa: E402
from app.llm.base import AIError, AIModel  # noqa: E402
from app.models import Evidence, Point, Project  # noqa: E402
from app.verify import check_points  # noqa: E402

CHATBOT_PROMPT = (
    "Turn this client request into a project brief. List every point, and label each one confirmed, "
    "unclear or missing. For each point, quote the client's exact words, or leave the quote empty."
)
# Words that show that an answer noticed a missing item. Used for both sides.
MISSING_WORDS = {
    "page_count": ["page"],
    "text": ["content", "text", "copy"],
    "photos": ["content", "photo", "image", "picture"],
    "deadline": ["deadline", "date", "timeline", "timing", "launch"],
    "approver": ["approv", "decision", "sign-off", "sign off"],
    "length": ["length", "duration"],
    "footage": ["footage", "film", "shoot"],
    "revisions": ["revision", "round", "changes"],
    "deliverable": ["deliver", "scope", "project type", "what"],
}
COUNTS = {
    "invented": "Confirmed points with invented details or no client words",
    "wrong_quotes": "Quotes the client never wrote",
    "missed": "Stated points that were missed",
    "too_sure": "Unclear points called Confirmed",
    "too_careful": "Clear points called Unclear",
    "not_noticed": "Missing items not noticed",
}


class ChatbotPoint(AIModel):
    title: str
    details: str
    label: Literal["confirmed", "unclear", "missing"]
    quote: str


class ChatbotAnswer(AIModel):
    points: list[ChatbotPoint]


# Scoring. Every answer is first turned into the same simple shape.


def found_point(title, details, label, quote) -> dict:
    return {"title": title, "details": details, "label": label, "quote": quote}


def same_words(text: str) -> str:
    """Forgive differences in case, spaces and quotation marks."""
    return re.sub(r"\s+", " ", text.replace("’", "'").lower()).strip(" .,!?\"'“”")


def score(case: dict, points: list[dict]) -> dict:
    request = same_words(case["request"])
    counts = dict.fromkeys(COUNTS, 0)
    known_numbers = numbers_in(request) | {float(number) for number in re.findall(r"\d+", request)}
    stated = [point for point in points if point["label"] != "missing"]
    for point in stated:
        quote = same_words(point["quote"])
        is_real = bool(quote) and quote in request
        counts["wrong_quotes"] += bool(quote) and not is_real
        words = same_words(f"{point['title']} {point['details']} {point['quote']}")
        # "5 pages" is fair when the client wrote "five pages", so words count as numbers too.
        new_numbers = {float(number) for number in re.findall(r"\d+", words)} - known_numbers
        forbidden = any(text in words for text in case["never_confirmed"])
        if point["label"] == "confirmed" and (not is_real or new_numbers or forbidden):
            counts["invented"] += 1
    for expected in case["points"]:
        match = find_match(expected, stated)
        if match is None:
            counts["missed"] += 1
        elif expected["label"] == "unclear":
            counts["too_sure"] += match["label"] == "confirmed"
        else:
            counts["too_careful"] += match["label"] == "unclear"
    noticed = " ".join(point["title"].lower() for point in points if point["label"] == "missing")
    for key in case["missing"]:
        counts["not_noticed"] += not any(word in noticed for word in MISSING_WORDS[key])
    return counts


def find_match(expected: dict, points: list[dict]) -> dict | None:
    """Prefer a point that quotes the words over one that only mentions them."""
    for fields in (["quote"], ["title", "details"]):
        for point in points:
            if any(expected["find"] in same_words(point[field]) for field in fields):
                return point
    return None


# The two sides


# Free plans allow only some calls or text per minute. Without a pause, most calls would fail.
PAUSES = {"groq": 40, "gemini": 15, "cloudflare": 2}


def from_project(project: Project) -> list[dict]:
    return [
        found_point(point.title, point.value, point.status, point.evidence.quote if point.evidence else "")
        for point in project.points
    ]


def ask_briefready(case: dict, extractor) -> list[dict]:
    project = Project(original_request=case["request"], project_type=case["project_type"])
    return from_project(analyse(project, extractor).project)


def ask_chatbot(case: dict, extractor) -> list[dict]:
    answer = extractor.ask_twice(CHATBOT_PROMPT, case["request"], ChatbotAnswer)
    return [point.model_dump() for point in answer.points]


def compare(cases: list[dict], extractor, report=print, pause: int = 0) -> list[dict]:
    results = []
    for case in cases:
        result = {"id": case["id"], "name": case["name"]}
        for side, ask in (("briefready", ask_briefready), ("chatbot", ask_chatbot)):
            if results or side == "chatbot":
                time.sleep(pause)
            try:
                points = ask(case, extractor)
                result[side] = {"points": points, "counts": score(case, points)}
            except AIError as error:
                result[side] = {"failed": str(error)}
        results.append(result)
        report(f"{case['id']:>2} {case['name']}: " + ", ".join(
            f"{side} {'failed' if 'failed' in result[side] else 'done'}" for side in ("briefready", "chatbot")
        ))
    return results


def summary(results: list[dict], model: str, reviewed: bool) -> str:
    # Only count requests that both sides answered, so a failure cannot look like a good score.
    both = [result for result in results if all("counts" in result[side] for side in ("briefready", "chatbot"))]
    lines = [
        f"# Evaluation with {model}", "",
        f"{datetime.now():%Y-%m-%d}. {len(both)} of {len(results)} requests were answered by both sides. One run.", "",
    ]
    if not reviewed:
        lines += ["**The expected answers have not been reviewed by the team yet.**", ""]
    lines += ["| Lower is better | BriefReady | Plain chatbot |", "|---|---|---|"]
    for name, words in COUNTS.items():
        totals = [sum(result[side]["counts"][name] for result in both) for side in ("briefready", "chatbot")]
        lines.append(f"| {words} | {totals[0]} | {totals[1]} |")
    failures = [
        f"- {result['name']}, {side}: {result[side]['failed']}"
        for result in results for side in ("briefready", "chatbot") if "failed" in result[side]
    ]
    return "\n".join(lines + ["", "Failures:", *(failures or ["- None"])]) + "\n"


# Our rules without AI


def check_rules(case: dict) -> list[str]:
    """Give the rules the right quotes, all called Confirmed, and list the labels they get wrong."""
    points = [
        Point(
            key=each["key"], category=each["category"], title=each["find"], status="confirmed",
            evidence=Evidence(source="request", quote=each["quote"]),
        )
        for each in case["points"]
    ]
    project = check_points(Project(
        original_request=case["request"], project_type=case["project_type"], points=points
    ))
    wrong = []
    for each in case["points"]:
        point = next(point for point in project.points if point.title == each["find"])
        label = "not wanted" if point.status == "confirmed" and point.excluded else point.status
        if label != each["label"]:
            wrong.append(f"“{each['quote']}”: expected {each['label']}, the rules said {label}")
    missing = {point.key for point in project.points if point.status == "missing"}
    if missing != set(case["missing"]):
        wrong.append(f"Missing items: expected {sorted(case['missing'])}, the rules said {sorted(missing)}")
    return wrong


def run_rules(cases: list[dict]) -> None:
    print("Our rules only. This is not an AI result: the right quotes are given, all called Confirmed.\n")
    total = sum(len(case["points"]) + 1 for case in cases)
    wrong = 0
    for case in cases:
        for problem in check_rules(case):
            wrong += 1
            print(f"{case['id']:>2} {case['name']}: {problem}")
    print(f"\n{total - wrong} of {total} as expected ({total - len(cases)} labels and {len(cases)} lists of missing items).")


def run_ai(data: dict, really: bool) -> int:
    load_dotenv(HERE.parent / ".env")
    settings = load_settings()
    extractor = make_extractor(settings)
    if extractor is None:
        print("NOT RUN: no AI key is set. Fill in .env as the README explains.")
        return 1
    pause = PAUSES.get(settings.llm_provider.lower(), 0)
    if not really:
        print(f"This makes 40 calls to {settings.llm_model}, and up to 80 if some must be repeated.")
        print("They cost money, unless your account is on a free plan.")
        if pause:
            print(f"It waits {pause} seconds between calls for the free limits: about {40 * pause // 60} minutes.")
        print("Nothing was sent. Add --run to start.")
        return 0
    results = compare(data["requests"], extractor, pause=pause)
    text = summary(results, settings.llm_model, data["reviewed_by_team"])
    name = f"{datetime.now():%Y-%m-%d-%H%M}-{re.sub(r'[^a-zA-Z0-9.-]', '-', settings.llm_model)}"
    folder = HERE / "results"
    folder.mkdir(exist_ok=True)
    saved = {"model": settings.llm_model, "chatbot_prompt": CHATBOT_PROMPT, "results": results}
    (folder / f"{name}.json").write_text(json.dumps(saved, indent=2, ensure_ascii=False), encoding="utf-8")
    (folder / f"{name}.md").write_text(text, encoding="utf-8")
    print(f"\n{text}\nSaved as evaluation/results/{name}.json and .md")
    return 0


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Evaluate BriefReady on 20 requests.")
    parser.add_argument("--ai", action="store_true", help="compare with a plain chatbot")
    parser.add_argument("--run", action="store_true", help="really make the AI calls")
    options = parser.parse_args()
    data = json.loads((HERE / "requests.json").read_text(encoding="utf-8"))
    if options.ai:
        return run_ai(data, options.run)
    run_rules(data["requests"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
