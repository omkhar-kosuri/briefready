from app.brief import build_brief
from app.questions import ask_next
from app.replies import preview_reply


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
