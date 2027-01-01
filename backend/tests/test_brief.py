from app.brief import build_brief
from app.models import BriefEdit, Project
from app.questions import ask_next
from app.replies import preview_reply
from app.verify import check_points

from .conftest import find, quoted


def lines(brief, title):
    section = next(section for section in brief.sections if section.title == title)
    return [(line.text, line.proof) for line in section.lines]


def test_sections_are_in_the_agreed_order(bakery):
    assert [section.title for section in build_brief(bakery).sections] == [
        "Summary", "Open points", "Features", "Not included",
    ]


def test_each_open_point_stands_once_at_the_top(bakery):
    brief = build_brief(bakery)
    every_line = [line.text for section in brief.sections for line in section.lines]
    assert len(brief.sections[1].lines) == brief.open_count
    assert [text for text in every_line if "Deadline" in text] == ["Deadline (Unclear): To be confirmed"]


def test_only_confirmed_points_are_facts(bakery):
    brief = build_brief(bakery)
    assert ("Deadline (Unclear): To be confirmed", "“in one month”") in lines(brief, "Open points")
    assert lines(brief, "Not included") == [("Online payment", "“No online payment”")]
    assert lines(brief, "Features") == [("Menu page", "“Must have a menu page”")]
    assert brief.open_count == 7 and not brief.ready_to_quote


def test_reply_updates_the_brief(bakery):
    brief = build_brief(preview_reply(ask_next(bakery), "S1: 1B").project)
    assert ("Ordering: WhatsApp button", "Client reply S1: 1B") in lines(brief, "Features")
    assert brief.open_count == 6


def test_unconfirmed_values_stay_out_of_the_facts(bakery):
    brief = build_brief(preview_reply(ask_next(bakery), "S1: 1C").project)
    assert all("Order form" not in line.text for section in brief.sections for line in section.lines)


def test_ready_only_when_nothing_is_open(bakery):
    bakery.points = [point for point in bakery.points if point.status == "confirmed"]
    assert build_brief(bakery).ready_to_quote


# The user's own wording


def line(brief, section, start):
    lines = next(each for each in brief.sections if each.title == section).lines
    return next(each for each in lines if (each.before_edit or each.text).startswith(start))


def edit(project, section, start, text):
    old = line(build_brief(project), section, start)
    project = project.model_copy(deep=True)
    project.brief_edits.append(BriefEdit(line_id=old.id, before=old.text, text=text))
    return check_points(project)


def test_every_line_can_be_edited(bakery):
    for section in build_brief(bakery).sections:
        for old in section.lines:
            brief = build_brief(edit(bakery, section.title, old.text, "New words"))
            changed = line(brief, section.title, old.text)
            assert (changed.text, changed.before_edit, changed.proof) == ("New words", old.text, old.proof)
            assert brief.old_edits == []


def test_an_edit_never_confirms_a_point(bakery):
    project = edit(bakery, "Open points", "Deadline", "Deadline: 5 March 2099")
    brief = build_brief(project)
    assert not line(brief, "Open points", "Deadline").confirmed
    assert brief.open_count == 7 and not brief.ready_to_quote
    assert find(project, "deadline") == find(bakery, "deadline")


def test_an_edit_is_put_aside_when_the_point_changes(bakery):
    project = edit(bakery, "Open points", "Ordering", "Ordering: by phone, I think")
    answered = check_points(preview_reply(ask_next(project), "S1: 1B").project)
    brief = build_brief(answered)
    assert line(brief, "Features", "Ordering").text == "Ordering: WhatsApp button"
    assert [old.text for old in brief.old_edits] == ["Ordering: by phone, I think"]


def test_an_edit_does_not_move_to_a_point_that_is_not_wanted(bakery):
    project = edit(bakery, "Features", "Menu page", "Menu page with prices")
    next(point for point in project.points if point.title == "Menu page").excluded = True
    assert [old.text for old in build_brief(project).old_edits] == ["Menu page with prices"]


# Not needed


def test_not_needed_is_shown_as_our_own_choice(bakery):
    bakery.not_needed = ["approver"]
    project = check_points(bakery)
    brief = build_brief(project)
    assert ("Who approves: not needed", "Decided by us, not by the client") in lines(brief, "Not included")
    assert brief.open_count == 6
    assert "approver" not in [question.point_key for question in ask_next(project).question_sets[0].questions]
    project.not_needed = []
    assert find(check_points(project), "approver").status == "missing"


def test_not_needed_cannot_hide_client_words_or_unknown_items(bakery):
    bakery.not_needed = ["ordering", "payment", "blog", "approver", "approver"]
    project = check_points(bakery)
    assert project.not_needed == ["approver"]
    assert find(project, "ordering").status == "unclear"


def test_a_late_client_answer_counts_more_than_not_needed(bakery):
    asked = ask_next(bakery)
    asked.not_needed = ["page_count"]
    asked = check_points(asked)
    assert check_points(preview_reply(asked, "S1: 2N").project).not_needed == ["page_count"]
    project = check_points(preview_reply(asked, "S1: 2B").project)
    assert find(project, "page_count").status == "confirmed" and project.not_needed == []


def test_the_number_of_pages_is_shown_as_a_number():
    for quote, text in [
        ("a website with 5 pages", "Number of pages: 5"), ("5-page", "Number of pages: 5"), ("five pages", "Number of pages: five"),
        ("no more than 5 pages", "Number of pages: no more than 5 pages"), ("not less than 5 pages", "Number of pages: not less than 5 pages"),
    ]:
        point = quoted("page_count", "deliverable", "Number of pages", quote, "confirmed")
        point.value = quote
        project = check_points(Project(original_request=f"We need {quote}.", project_type="website", points=[point]))
        assert lines(build_brief(project), "Deliverables")[0][0] == text
