"""Fixed answers in the shape Claude sends, so tests need no key, no internet and no money.

Only tests use this file. The app itself never invents AI answers.
"""

import json

import httpx2

from app.llm.claude import ClaudeExtractor

BAKERY_POINTS = [
    ("custom", "deliverable", "Bakery website", "confirmed", False, "bakery website"),
    ("custom", "feature", "Menu page", "confirmed", False, "Must have a menu page"),
    ("payment", "feature", "Online payment", "confirmed", True, "No online payment"),
    ("style", "style", "Visual style", "unclear", False, "simple, modern"),
    ("deadline", "date", "Deadline", "unclear", False, "in one month"),
    ("ordering", "feature", "Online orders", "unclear", False, "Maybe online orders"),
]
# An AI that is sure about everything and misses the "no". The rules must correct it.
TOO_SURE = [(key, kind, title, "confirmed", False, quote) for key, kind, title, _, _, quote in BAKERY_POINTS]
FIELDS = ("key", "category", "title", "status", "excluded", "quote")


def answer(points=BAKERY_POINTS, project_type="website", main_item="") -> str:
    return json.dumps(
        {
            "project_type": project_type,
            "main_item": main_item,
            "points": [dict(zip(FIELDS, point)) for point in points],
        }
    )


def message(text: str, stop_reason: str = "end_turn") -> httpx2.Response:
    return httpx2.Response(
        200,
        json={
            "id": "msg_test",
            "type": "message",
            "role": "assistant",
            "model": "test-model",
            "content": [{"type": "text", "text": text}] if text else [],
            "stop_reason": stop_reason,
            "stop_sequence": None,
            "usage": {"input_tokens": 1, "output_tokens": 1},
        },
    )


def problem(status: int) -> httpx2.Response:
    return httpx2.Response(
        status, json={"type": "error", "error": {"type": "test_error", "message": "test"}}
    )


def extractor_with(handler) -> ClaudeExtractor:
    """The real adapter, connected to a pretend internet."""
    client = httpx2.Client(transport=httpx2.MockTransport(handler))
    return ClaudeExtractor("test-key", "test-model", http_client=client)
