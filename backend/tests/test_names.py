"""Names in the brief. The first two requests are from the problem statement and a live try on 2027-01-01."""

import pytest

from app.analyse import analyse, is_language
from app.brief import build_brief
from app.models import Project

from .fake_claude import answer, extractor_with, message


def brief_lines(text, points, kind="website"):
    extractor = extractor_with(lambda _: message(answer(points)))
    project = analyse(Project(original_request=text, project_type=kind), extractor).project
    brief = build_brief(project)
    lines = {section.title: [(line.text, line.proof) for line in section.lines] for section in brief.sections}
    return lines, [item.item for item in brief.done]


def test_a_vague_word_is_not_in_the_checklist_when_it_is_asked_about():
    lines, checklist = brief_lines("Build a modern website quickly", [
        ("custom", "deliverable", "modern website", "confirmed", False, "modern website"),
        ("deadline", "date", "Deadline", "unclear", False, "quickly"),
    ])
    assert checklist == ["Website"]
    assert lines["Deliverables"] == [("Website", "“modern website”")]  # the client's words stay whole
    assert ("Visual style (Unclear): To be confirmed", "“modern”") in lines["Open points"]


def test_language_budget_and_features_read_well():
    text = "A 4 page website with a contact form. It must be in English. Budget is 20,000 rupees."
    lines, checklist = brief_lines(text, [
        ("page_count", "deliverable", "Number of pages", "confirmed", False, "4 page website"),
        ("features", "feature", "Main features", "confirmed", False, "contact form"),
        ("style", "style", "Visual style", "confirmed", False, "in English"),
        ("budget", "constraint", "Budget", "confirmed", False, "Budget is 20,000 rupees"),
    ])
    assert [text for text, _ in lines["Constraints"]] == ["Language: in English", "Budget: 20,000 rupees"]
    assert "Contact form" in checklist


@pytest.mark.parametrize(
    ("title", "quote", "style", "name"),
    [
        ("simple modern bakery website", "simple, modern bakery website", "simple, modern", "Bakery website"),
        ("very stylish and elegant poster", "very stylish and elegant poster", "stylish, elegant", "Poster"),
        # "Bold" is not in our word list, so the name stays as it is.
        ("stylish and bold poster", "stylish and bold poster", "stylish", "stylish and bold poster"),
        # Nobody asks about "premium" here, so it must not get lost.
        ("premium website", "premium website", "modern look", "premium website"),
        ("make it look good on phones", "make it look good on phones", "good", "make it look good on phones"),
        ("fast loading", "fast loading", "modern", "fast loading"),
    ],
)
def test_only_words_that_are_asked_about_leave_the_name(title, quote, style, name):
    _, checklist = brief_lines(f"We want: {quote}. Also {style}.", [
        ("custom", "deliverable", title, "confirmed", False, quote),
        ("style", "style", "Visual style", "unclear", False, style),
    ])
    assert checklist == [name]


@pytest.mark.parametrize(
    ("quote", "expected"),
    [("in English", True), ("must be in Hindi and English", True), ("English breakfast photos", False), ("in blue", False), ("modern English style", False)],
)
def test_language(quote, expected):
    assert is_language(quote) is expected


CLINIC = "A website in English. Our manager Priya will send the text and photos."


@pytest.mark.parametrize(
    "points",
    [
        # Three answers that real AI gave to such a request on 2027-01-01.
        [("text", "responsibility", "Text", "confirmed", False, "Priya will send the text"),
         ("photos", "responsibility", "Photos", "confirmed", False, "Priya will send the photos")],
        [("custom", "responsibility", "Priya will send the text and photos", "confirmed", False, "Our manager Priya will send the text and photos"),
         ("text", "responsibility", "Text", "confirmed", False, "in English")],
        [("text", "responsibility", "Text", "confirmed", False, "Our manager Priya will send the text and photos")],
    ],
)
def test_text_and_photos_from_one_person_are_both_settled(points):
    extractor = extractor_with(lambda _: message(answer(points)))
    project = analyse(Project(original_request=CLINIC, project_type="website"), extractor).project
    for key in ("text", "photos"):
        [point] = [each for each in project.points if each.key == key]
        assert point.status == "confirmed" and point.evidence.quote.endswith("will send the text and photos")


def test_only_what_is_sent_counts():
    extractor = extractor_with(lambda _: message(answer([
        ("custom", "responsibility", "Priya checks the text", "confirmed", False, "Priya checks the text")])))
    project = analyse(Project(original_request="Priya checks the text and photos.", project_type="website"), extractor).project
    assert {each.key: each.status for each in project.points}["text"] == "unclear"


def test_ai_may_not_put_the_website_itself_under_features():
    for key, title in (("custom", "Website for my gym"), ("features", "Main features")):
        extractor = extractor_with(lambda _: message(answer([(key, "feature", title, "confirmed", False, "Website for my gym")])))
        project = analyse(Project(original_request="Website for my gym. Must have a map.", project_type="website"), extractor).project
        sections = {each.title: [line.text for line in each.lines] for each in build_brief(project).sections}
        assert sections["Deliverables"] == ["Website for my gym"] and "Features" not in sections
