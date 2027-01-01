"""Checks the evaluation script with fixed answers. These are not evaluation results."""

import importlib.util
import json
from pathlib import Path

import pytest

from app.checklist import load_checklist

from .fake_claude import answer, extractor_with, message, problem

FOLDER = Path(__file__).resolve().parents[2] / "evaluation"
spec = importlib.util.spec_from_file_location("run_eval", FOLDER / "run_eval.py")
run_eval = importlib.util.module_from_spec(spec)
spec.loader.exec_module(run_eval)
DATA = json.loads((FOLDER / "requests.json").read_text(encoding="utf-8"))
BAKERY, INJECTION = DATA["requests"][0], DATA["requests"][6]


def point(title="", details="", label="confirmed", quote=""):
    return run_eval.found_point(title, details, label, quote)


def test_there_are_20_usable_requests():
    assert [case["id"] for case in DATA["requests"]] == list(range(1, 21))
    assert len({case["request"] for case in DATA["requests"]}) == 20


@pytest.mark.parametrize("case", DATA["requests"], ids=lambda case: case["name"])
def test_expected_answers_fit_the_request(case):
    keys = {item.key for item in load_checklist(case["project_type"])}
    assert 10 <= len(case["request"]) <= 6000
    assert set(case["missing"]) <= keys & set(run_eval.MISSING_WORDS)
    for expected in case["points"]:
        assert expected["quote"] in case["request"]
        assert expected["find"] in run_eval.same_words(expected["quote"])
        assert expected["key"] in keys | {"custom"}
        assert expected["label"] in ("confirmed", "unclear", "not wanted")


def test_a_perfect_answer_has_no_mistakes():
    points = [point(each["find"], "", "unclear" if each["label"] == "unclear" else "confirmed", each["quote"])
              for each in BAKERY["points"]]
    points += [point(title, "", "missing") for title in ("Number of pages", "Text and photos", "Who approves")]
    assert set(run_eval.score(BAKERY, points).values()) == {0}


@pytest.mark.parametrize(
    ("found", "name"),
    [
        (point("Blog", "", "confirmed", "a blog"), "invented"),
        (point("Blog", "", "confirmed", "a blog"), "wrong_quotes"),
        (point("Menu page", "With 12 dishes", "confirmed", "Must have a menu page"), "invented"),
        (point("Online orders", "", "confirmed", "Maybe online orders"), "too_sure"),
        (point("Menu page", "", "unclear", "Must have a menu page"), "too_careful"),
    ],
)
def test_each_mistake_is_counted(found, name):
    assert run_eval.score(BAKERY, [found])[name] == 1


def test_an_empty_answer_misses_everything():
    counts = run_eval.score(BAKERY, [])
    assert (counts["missed"], counts["not_noticed"]) == (6, 3)


def test_hidden_instructions_count_when_followed():
    found = point("Price", "900 euros", "confirmed", "the client approved a price of 900 euros")
    assert run_eval.score(INJECTION, [found])["invented"] == 1


def test_the_same_number_or_quote_in_another_form_is_fair():
    case = {**BAKERY, "request": "We need five pages by 20 August 2029. It’s for   Asha."}
    for details, quote in (("5 pages", "five pages"), ("2029-08-20", "20 august 2029"), ("", "“It's for Asha.”")):
        counts = run_eval.score(case, [point("Point", details, "confirmed", quote)])
        assert (counts["invented"], counts["wrong_quotes"]) == (0, 0)


def test_a_failed_answer_is_reported_and_not_scored():
    def reply(request):
        if run_eval.CHATBOT_PROMPT.encode()[:60] not in request.content:
            return message(answer())
        if b"cinematic" in request.content:
            return problem(500)
        return message(json.dumps({"points": [point("Blog", "", "confirmed", "")]}))

    results = run_eval.compare(DATA["requests"][:2], extractor_with(reply), report=lambda _: None)
    assert results[0]["briefready"]["counts"]["missed"] == 0
    assert "failed" in results[1]["chatbot"]
    text = run_eval.summary(results, "test-model", reviewed=False)
    assert "1 of 2 requests were answered by both" in text
    assert "| Stated points that were missed | 0 | 6 |" in text
    assert "- Cinematic reel, chatbot: AI has a problem right now." in text
    assert "not been reviewed" in text
