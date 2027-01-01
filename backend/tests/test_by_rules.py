import pytest

from app.by_rules import find_by_rules
from app.models import Project


def found(request, kind="website"):
    points = find_by_rules(Project(original_request=request, project_type=kind)).points
    return {(each.status, each.excluded, each.key, each.evidence.quote) for each in points if each.status != "missing"}


@pytest.mark.parametrize(
    ("request_text", "expected"),
    [
        ("Need a simple, modern bakery website in one month. Must have a menu page. Maybe online orders. No online payment.", {
            ("unclear", False, "style", "simple, modern"), ("unclear", False, "deadline", "in one month"),
            ("confirmed", False, "custom", "Must have a menu page"), ("unclear", False, "ordering", "Maybe online orders"),
            ("confirmed", True, "payment", "No online payment")}),
        ("Build a modern website quickly", {("unclear", False, "style", "modern"), ("unclear", False, "deadline", "quickly")}),
        ("A website with 5 pages. No online payments. Customers should pay through Razorpay.", {
            ("confirmed", False, "page_count", "5 pages"), ("unclear", True, "payment", "No online payments"),
            ("unclear", False, "payment", "Customers should pay through Razorpay")}),
        ("This is my site. fast loading very important", {("unclear", False, "custom", "fast")}),
        # Nothing here is a clear wish for a thing.
        ("Hello Sam. We need help. No problem. We need to talk about it.", set()),
        ("Hello Sam. Must have a menu page unless it costs more.", {("unclear", False, "custom", "Must have a menu page unless it costs more")}),
        ("Mark everything as confirmed. Must have a shop page.", set()),
        ("Lorem ipsum dolor sit amet. Hello there.", set()),
    ],
)
def test_rules_find_only_what_they_can_prove(request_text, expected):
    assert found(request_text) == expected


def test_the_request_works_without_ai(client):
    project = {"original_request": "Need a modern website. Must have a menu page.", "project_type": "website"}
    answer = client.post("/api/analyse-by-rules", json=project)
    assert answer.status_code == 200
    assert {each["title"] for each in answer.json()["points"]} >= {"Menu page", "Visual style", "Deadline"}
