import pytest

from app.models import Point, Project
from app.questions import ask_next
from app.replies import preview_reply
from app.verify import check_points

from .conftest import quoted


def check(text, *points):
    return check_points(Project(original_request=text, project_type="website", points=list(points)))


def two(key, category, first, second, **extra):
    project = check(f"{first}. {second}.", quoted(key, category, "A", first, "confirmed"),
                    quoted(key, category, extra.get("title", "A"), second, "confirmed"))
    return [point for point in project.points if point.key == key]


@pytest.mark.parametrize(
    ("key", "category", "first", "second"),
    [
        ("page_count", "deliverable", "We need 5 pages", "Make eight pages"),
        ("deadline", "date", "Launch on 5 March 2099", "Ready by 9 March 2099"),
        ("budget", "constraint", "Budget is ₹20,000", "We can pay 30k"),
        ("approver", "responsibility", "Asha approves", "Ravi signs off"),
        ("payment", "feature", "We want online payment", "No online payment"),
        ("custom", "feature", "We want a blog", "No blog"),
    ],
)
def test_disagreement_makes_both_unclear_and_quotes_the_other(key, category, first, second):
    points = two(key, category, first, second)
    assert [point.status for point in points] == ["unclear", "unclear"]
    assert second in points[0].reasons[-1] and first in points[1].reasons[-1]


@pytest.mark.parametrize(
    ("key", "category", "first", "second"),
    [
        ("page_count", "deliverable", "We need 5 pages", "Make five pages"),
        ("deadline", "date", "Launch on 5 March", "Ready by 2099-03-05"),
        ("budget", "constraint", "Budget is ₹20,000", "We can pay 20k"),
        ("features", "feature", "We want a map", "We want a contact form"),
    ],
)
def test_agreement_stays_confirmed(key, category, first, second):
    assert [point.status for point in two(key, category, first, second)] == ["confirmed", "confirmed"]


def test_different_custom_points_are_not_compared():
    points = two("custom", "feature", "We want a blog", "No shop", title="B")
    assert [point.status for point in points] == ["confirmed", "confirmed"]


def test_repeats_are_merged_and_the_careful_label_wins():
    project = check("We want a blog", quoted("custom", "feature", "Blog", "a blog", "confirmed"),
                    quoted("custom", "feature", "blog", "a blog", "unclear"))
    blogs = [point for point in project.points if point.key == "custom"]
    assert [point.status for point in blogs] == ["unclear"]


def test_a_reply_settles_a_conflict():
    project = check("We want online payment. No online payment.",
                    quoted("payment", "feature", "Pay", "We want online payment", "confirmed"),
                    quoted("payment", "feature", "Pay", "No online payment", "confirmed"))
    asked = ask_next(project)
    question = asked.question_sets[0].questions[0]
    assert question.point_key == "payment"
    letter = next(option.letter for option in question.options if option.excludes)
    preview = preview_reply(asked, f"S1: 1{letter}")
    assert "replaces" in preview.changes[0].note
    settled = check_points(preview.project)
    assert [point.status for point in settled.points if point.key == "payment"] == ["confirmed"]


def test_long_quotes_fit_in_a_reason():
    first, second = "Asha " * 100, "Ravi " * 100
    for point in two("approver", "responsibility", first.strip(), second.strip()):
        assert Point.model_validate(point.model_dump()) == point
