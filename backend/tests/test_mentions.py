"""Never say Missing for something that the request mentions."""

import pytest

from app.checklist import load_checklist
from app.mentions import MENTIONED, TOPICS
from app.models import Point, Project
from app.questions import ask_next
from app.replies import preview_reply
from app.verify import check_points

from .conftest import BAKERY, find, quoted


def status(text, key, kind="website", **extra):
    project = check_points(Project(original_request=text, project_type=kind, **extra))
    return {each.key: each.status for each in project.points}.get(key)


@pytest.mark.parametrize(
    ("text", "key", "kind"),
    [
        ("A site with five pages in it", "page_count", "website"), ("A few pages would do", "page_count", "website"),
        ("The wording comes later", "text", "website"), ("We want a photo gallery", "photos", "website"),
        ("Pictures are on my phone", "photos", "website"), ("We open on 5 March", "deadline", "website"),
        ("The deadline is flexible", "deadline", "website"), ("I want it ASAP please", "deadline", "website"),
        ("My boss must approve it", "approver", "website"), ("She has the final say", "approver", "website"),
        ("Make it 60 seconds long", "length", "video"), ("The clips are in a folder", "footage", "video"),
        ("Two rounds of changes", "revisions", "video"), ("A nice logo for us", "deliverable", "general"),
    ],
)
def test_a_mentioned_item_is_unclear_and_shows_the_words(text, key, kind):
    project = check_points(Project(original_request=text, project_type=kind))
    point = find(project, key)
    assert point.status == "unclear" and MENTIONED in point.reasons
    assert point.evidence.quote in text
    assert any(point.evidence.quote == each.quote for each in project.rule_warnings)


def test_words_that_mean_something_else_are_not_a_mention():
    assert status("This is my site with a menu page. Text me on Monday.", "page_count") == "missing"
    assert status("This is my site with a menu page. Text me on Monday.", "text") == "missing"
    assert status("This is my site with a menu page.", "deadline") == "missing"


def test_every_required_item_can_be_noticed():
    for kind in ("website", "video", "general"):
        assert {item.key for item in load_checklist(kind) if item.required} <= set(TOPICS)


def test_checking_twice_changes_nothing():
    once = check_points(Project(original_request=BAKERY + " We want a photo gallery.", project_type="website"))
    assert check_points(once) == once


def test_a_real_point_takes_its_place():
    project = check_points(Project(original_request=BAKERY, project_type="website"))
    project.points.append(quoted("deadline", "date", "Deadline", "in one month", "unclear"))
    points = [each for each in check_points(project).points if each.key == "deadline"]
    assert len(points) == 1 and MENTIONED not in points[0].reasons


def test_the_user_can_say_that_it_is_not_needed():
    assert status("We want a photo gallery", "photos", not_needed=["photos"]) is None


def test_an_item_the_user_asks_about_is_checked_too():
    asked = Point(key="budget", category="constraint", title="Budget", status="missing")
    assert status("A shop site. We have 20,000 rupees.", "budget", points=[asked]) == "unclear"
    assert status("A shop site for us.", "budget", points=[asked]) == "missing"


def test_the_clients_answer_settles_it():
    project = ask_next(check_points(Project(original_request="We want a photo gallery", project_type="website")))
    number = next(each.number for each in project.question_sets[0].questions if each.point_key == "photos")
    answered = check_points(preview_reply(project, f"S1: {number}A").project)
    points = [each for each in answered.points if each.key == "photos"]
    assert len(points) == 1 and points[0].evidence.source == "client_reply"
