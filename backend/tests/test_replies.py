import pytest

from app.models import Evidence
from app.questions import ask_next
from app.replies import ReplyError, preview_reply
from app.verify import check_points

from .conftest import count, find


@pytest.fixture
def asked(bakery):
    return ask_next(bakery)


def apply(project, reply):
    return check_points(preview_reply(project, reply).project)


def test_ordering_is_asked_first(asked):
    question = asked.question_sets[0].questions[0]
    assert question.text == "How should customers order?"
    assert [option.letter for option in question.options] == ["A", "B", "C", "X", "N"]


@pytest.mark.parametrize("reply", ["S1: 1B", " s1: 1b ", "S1:1B", "s1 1 b", "S1,\n1B."])
def test_whatsapp_button_confirms_ordering(asked, reply):
    project = apply(asked, reply)
    point = find(project, "ordering")
    assert (point.status, point.value, point.excluded) == ("confirmed", "WhatsApp button", False)
    assert point.evidence.reply_code == "S1: 1B"
    assert (count(project, "confirmed"), count(project, "unclear"), count(project, "missing")) == (3, 2, 3)


def test_preview_changes_nothing(asked):
    before = asked.model_dump()
    preview = preview_reply(asked, "S1: 1B")
    assert asked.model_dump() == before
    assert (preview.change.before, preview.change.after) == ("unclear", "confirmed")


def test_no_online_orders_is_an_exclusion(asked):
    point = find(apply(asked, "S1: 1A"), "ordering")
    assert point.status == "confirmed" and point.excluded


def test_extra_work_waits_for_confirmation(asked):
    project = apply(asked, "S1: 1C")
    point = find(project, "ordering")
    assert point.status == "unclear" and point.awaiting_confirmation
    assert "Form validation and order submission" in point.reasons[0]
    point.status = "confirmed"  # even if someone edits the data by hand
    assert find(check_points(project), "ordering").status == "unclear"


def test_not_sure_stays_open_and_asks_something_else_next(asked):
    project = apply(asked, "S1: 1N")
    assert find(project, "ordering").status == "unclear"
    assert find(project, "ordering").evidence.quote == "Maybe online orders"
    following = ask_next(project).question_sets[-1]
    assert following.number == 2
    assert following.questions[0].point_key == "page_count"


def test_other_keeps_the_words_but_stays_unclear(asked):
    point = find(apply(asked, "S1: 1X by phone only"), "ordering")
    assert (point.status, point.value) == ("unclear", "by phone only")
    assert point.evidence.quote == "S1: 1X by phone only"


@pytest.mark.parametrize(
    "reply, message",
    [
        ("1B", "set number is missing"),
        ("yes please", "No Reply Code"),
        ("S1", "No Reply Code"),
        ("S1: 1BB", "No Reply Code"),
        ("S9: 1B", "no question set S9"),
        ("S1: 4B", "no question 4"),
        ("S1: 1D", "no option D"),
        ("S1: 1A 1B", "one answer at a time"),
    ],
)
def test_bad_replies_are_refused(asked, reply, message):
    with pytest.raises(ReplyError, match=message):
        preview_reply(asked, reply)


def test_old_set_is_refused(asked):
    newer = ask_next(asked)
    with pytest.raises(ReplyError, match="old set"):
        preview_reply(newer, "S1: 1B")


def test_same_set_cannot_be_answered_twice(asked):
    with pytest.raises(ReplyError, match="already answered"):
        preview_reply(apply(asked, "S1: 1B"), "S1: 1A")


def test_late_reply_cannot_change_a_settled_point(asked):
    ordering = find(asked, "ordering")
    ordering.status = "confirmed"
    ordering.evidence = Evidence(source="request", quote="Must have a menu page")
    with pytest.raises(ReplyError, match="old set"):
        preview_reply(check_points(asked), "S1: 1A")


def test_stored_reply_cannot_be_moved_to_another_value(asked):
    project = apply(asked, "S1: 1B")
    find(project, "ordering").value = "Full online shop"
    assert find(check_points(project), "ordering").status == "unclear"
