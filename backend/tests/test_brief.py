from app.brief import build_brief
from app.models import BriefEdit
from app.questions import ask_next
from app.replies import preview_reply
from app.verify import check_points

from .conftest import find


def lines(brief, title):
    section = next(section for section in brief.sections if section.title == title)
    return [(line.text, line.proof) for line in section.lines]


def test_sections_are_in_the_agreed_order(bakery):
    assert [section.title for section in build_brief(bakery).sections] == [
        "Summary", "Deliverables", "Features", "Not included", "Constraints",
        "Dates", "Responsibilities", "Open points", "Checklist",
    ]


def test_open_points_say_to_be_confirmed(bakery):
    brief = build_brief(bakery)
    assert lines(brief, "Dates") == [("Deadline: To be confirmed", "")]
    assert ("Ordering: To be confirmed", "") in lines(brief, "Features")
    assert lines(brief, "Not included") == [("Online payment", "“No online payment”")]
    assert lines(brief, "Checklist") == [("Menu page", "“Must have a menu page”")]
    assert brief.open_count == 6 and not brief.ready_to_quote


def test_reply_updates_the_brief(bakery):
    brief = build_brief(preview_reply(ask_next(bakery), "S1: 1B").project)
    assert ("Ordering: WhatsApp button", "Client reply S1: 1B") in lines(brief, "Checklist")
    assert brief.open_count == 5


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
    project = edit(bakery, "Dates", "Deadline", "Deadline: 5 March 2099")
    brief = build_brief(project)
    assert not line(brief, "Dates", "Deadline").confirmed
    assert brief.open_count == 6 and not brief.ready_to_quote
    assert find(project, "deadline") == find(bakery, "deadline")


def test_an_edit_shows_everywhere_the_point_is_used(bakery):
    brief = build_brief(edit(bakery, "Features", "Menu page", "Menu page with prices"))
    assert line(brief, "Checklist", "Menu page").text == "Menu page with prices"


def test_an_edit_is_put_aside_when_the_point_changes(bakery):
    project = edit(bakery, "Features", "Ordering", "Ordering: by phone, I think")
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
    assert brief.open_count == 5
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
