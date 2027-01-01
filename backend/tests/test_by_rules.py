import pytest

from app.brief import build_brief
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


GYM = (
    "Website for my gym. Launch no later than 15 March. My cousin will send photos. "
    "It should have not only a contact form but also class booking. We need 5 pages."
)


def test_the_gym_request_without_ai():
    project = find_by_rules(Project(original_request=GYM, project_type="website"))
    assert {(each.title, each.category, each.status) for each in project.points} == {
        ("Website for my gym", "deliverable", "confirmed"), ("Number of pages", "deliverable", "confirmed"),
        ("Deadline", "date", "confirmed"), ("Photos", "responsibility", "confirmed"),
        ("Contact form", "feature", "confirmed"), ("Class booking", "feature", "confirmed"),
        ("Text", "responsibility", "missing"), ("Who approves", "responsibility", "missing"),
    }
    sections = {each.title: [line.text for line in each.lines] for each in build_brief(project).sections}
    assert sections["Deliverables"] == ["Website for my gym", "Number of pages: 5"]
    assert sections["Features"] == ["Contact form", "Class booking"]
    assert sections["Dates"] == ["Deadline: no later than 15 March"]
    assert sections["Responsibilities"] == ["Photos: My cousin will send photos"]


@pytest.mark.parametrize(
    ("request_text", "key", "status"),
    [
        ("I need it by 15 March please.", "deadline", "confirmed"),
        ("The deadline is 15 March.", "deadline", "confirmed"),
        # A date that is not clearly the deadline, or is not certain.
        ("We open on 5 March.", "deadline", "unclear"),
        ("Our shop was closed by 5 March.", "deadline", "unclear"),
        ("Maybe it must be ready by 15 March.", "deadline", "unclear"),
        ("Ready no later than 31 February.", "deadline", "unclear"),
        ("Priya will send the text.", "text", "confirmed"),
        # Uploading is a feature here, and a question is no promise.
        ("Customers can upload photos.", "photos", "unclear"),
        ("Customers will send photos.", "photos", "unclear"),
        ("Will your team send photos?", "photos", "unclear"),
        ("My cousin will not send photos.", "photos", "unclear"),
        ("No photos please.", "photos", "unclear"),
    ],
)
def test_rules_confirm_only_what_is_certain(request_text, key, status):
    points = find_by_rules(Project(original_request=request_text, project_type="website")).points
    assert [each.status for each in points if each.key == key] == [status]


@pytest.mark.parametrize(
    ("request_text", "kind", "deliverable"),
    [
        ("I need a website for my gym with 5 pages.", "website", "Website for my gym"),
        ("We need a bakery website.", "website", "Bakery website"),
        ("Need a poster for my shop.", "general", "Poster for my shop"),
    ],
)
def test_the_main_thing_is_a_deliverable(request_text, kind, deliverable):
    brief = build_brief(find_by_rules(Project(original_request=request_text, project_type=kind)))
    assert {each.title: each.lines[0].text for each in brief.sections}["Deliverables"] == deliverable


def test_a_part_of_the_site_stays_a_feature():
    for words in ("Must have a menu page", "Must have a map on our site"):
        points = find_by_rules(Project(original_request=f"{words}.", project_type="website")).points
        assert points[0].category == "feature"


def test_not_only_keeps_the_sure_half():
    assert found("Add not only a map but maybe a blog.") == {
        ("confirmed", False, "custom", "a map"), ("unclear", False, "custom", "maybe a blog")}


def test_two_different_dates_or_page_counts_are_a_conflict():
    project = find_by_rules(Project(
        original_request="It must be ready by 10 March. Please finish it by 5 March. We need 4 pages. We need 7 pages.", project_type="website"))
    assert [(each.key, each.status) for each in project.points[:4]] == [
        ("deadline", "unclear"), ("deadline", "unclear"), ("page_count", "unclear"), ("page_count", "unclear")]
    assert [each.kind for each in project.rule_warnings] == ["conflict", "conflict"]
