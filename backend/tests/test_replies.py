import pytest

from app.models import Evidence, Project
from app.questions import ask_next
from app.replies import preview_reply
from app.reply_codes import ReplyError
from app.verify import check_points

from .conftest import count, find, quoted


@pytest.fixture
def asked(bakery):
    return ask_next(bakery)


def apply(project, reply, point_id=""):
    return check_points(preview_reply(project, reply, point_id).project)


def review(project, key):
    """What the page does when the user presses Mark as Confirmed."""
    point = find(project, key)
    point.status, point.reviewed_by_user, point.reasons = "confirmed", True, []
    return find(check_points(project), key)


def keys(project):
    return [question.point_key for question in project.question_sets[-1].questions]


# Questions


def test_five_questions_by_priority(asked):
    assert keys(asked) == ["ordering", "page_count", "content", "style", "deadline"]
    assert [question.number for question in asked.question_sets[0].questions] == [1, 2, 3, 4, 5]
    for question in asked.question_sets[0].questions:
        assert [option.letter for option in question.options][-2:] == ["X", "N"]


def test_settled_points_are_not_asked(asked):
    assert "payment" not in keys(asked)


def test_nothing_to_ask():
    project = check_points(Project(original_request="A plan with no needs", project_type="general"))
    for point in project.points:
        point.status = "confirmed"
    assert ask_next(project).question_sets == []


def test_points_outside_the_checklist_are_asked_too():
    text = "Maybe a blog page. Maybe a shop. It must feel warm."
    project = ask_next(check_points(Project(original_request=text, project_type="website", points=[
        quoted("custom", "feature", "Blog", "a blog page", "unclear"),
        quoted("custom", "feature", "Shop", "a shop", "unclear"),
        quoted("custom", "style", "Feeling", "feel warm", "unclear")])))
    project = apply(project, "S1: 1A 2A 3A 4A")
    second = ask_next(project)
    questions = second.question_sets[-1].questions
    assert [question.text for question in questions] == [
        "You wrote “a blog page”. Should we include this?",
        "You wrote “a shop”. Should we include this?",
        "You wrote “feel warm”. What exactly do you mean? To explain, reply X and your answer.",
    ]
    done = apply(second, "S2: 1A 2B")
    status = {point.title: (point.status, point.excluded) for point in done.points}
    assert status["Blog"] == ("confirmed", False)
    assert status["Shop"] == ("confirmed", True)
    assert status["Feeling"] == ("unclear", False)


# Chosen letters


def test_whatsapp_button_confirms_ordering(asked):
    project = apply(asked, "S1: 1B")
    point = find(project, "ordering")
    assert (point.status, point.value, point.excluded) == ("confirmed", "WhatsApp button", False)
    assert point.evidence.reply_code == "S1: 1B"
    assert (count(project, "confirmed"), count(project, "unclear"), count(project, "missing")) == (3, 2, 3)


def test_several_answers_at_once(asked):
    preview = preview_reply(asked, "S1: 1B 2N 3A")
    assert [(change.before, change.after) for change in preview.changes] == [
        ("unclear", "confirmed"), ("missing", "missing"), ("missing", "confirmed")]
    project = check_points(preview.project)
    assert find(project, "content").value == "We will send all text and photos"
    assert find(project, "content").evidence.reply_code == "S1: 3A"
    assert check_points(project) == project


def test_preview_changes_nothing(asked):
    before = asked.model_dump()
    preview_reply(asked, "S1: 1B 2A")
    assert asked.model_dump() == before


def test_no_online_orders_is_an_exclusion(asked):
    point = find(apply(asked, "S1: 1A"), "ordering")
    assert point.status == "confirmed" and point.excluded


def test_not_sure_stays_open_and_comes_last_next_time(asked):
    project = apply(asked, "S1: 1N")
    point = find(project, "ordering")
    assert point.status == "unclear" and point.evidence.quote == "Maybe online orders"
    following = ask_next(project)
    assert following.question_sets[-1].number == 2
    assert "ordering" not in keys(following)[:1]


# Extra work


def test_extra_work_needs_a_second_yes(asked):
    preview = preview_reply(asked, "S1: 1C")
    assert preview.changes[0].scope == "Form validation and order submission"
    project = check_points(preview.project)
    point = find(project, "ordering")
    assert point.status == "unclear" and point.awaiting_confirmation

    second = ask_next(project)
    question = second.question_sets[-1].questions[0]
    assert question.text == (
        "Ordering: Order form (takes longer). This adds work: Form validation and order submission. Go ahead?")
    agreed = apply(second, "S2: 1A")
    point = find(agreed, "ordering")
    assert (point.status, point.value, point.awaiting_confirmation) == ("confirmed", "Order form (takes longer)", False)
    assert point.evidence.reply_code == "S2: 1A"


def test_extra_work_refused_opens_the_question_again(asked):
    second = ask_next(apply(asked, "S1: 1C 2A 3A 4A 5A"))
    refused = apply(second, "S2: 1B")
    point = find(refused, "ordering")
    assert (point.status, point.value, point.awaiting_confirmation) == ("unclear", "", False)
    third = ask_next(refused).question_sets[-1].questions
    assert "How should customers order?" in [question.text for question in third]


def test_extra_work_stays_open_when_the_client_is_not_sure(asked):
    project = apply(ask_next(apply(asked, "S1: 1C 2A 3A 4A 5A")), "S2: 1N")
    assert find(project, "ordering").awaiting_confirmation
    assert any(question.confirms for question in ask_next(project).question_sets[-1].questions)


def test_a_yes_with_a_condition_needs_a_review(asked):
    project = apply(ask_next(apply(asked, "S1: 1C")), "S2: 1A but only if it is cheap")
    point = find(project, "ordering")
    assert point.status == "unclear" and not point.awaiting_confirmation
    assert review(project, "ordering").status == "unclear"  # "only if" is still a doubt


def test_extra_work_cannot_be_confirmed_by_hand(asked):
    for key in ("status", "reviewed_by_user"):
        project = apply(asked, "S1: 1C")
        point = find(project, "ordering")
        point.status = "confirmed"
        setattr(point, key, "confirmed" if key == "status" else True)
        assert find(check_points(project), "ordering").status == "unclear"


def test_edited_scope_is_used_in_the_next_question(asked):
    asked.question_sets[0].questions[0].options[2].scope = "A form with five fields"
    second = ask_next(apply(asked, "S1: 1C"))
    assert "A form with five fields" in second.question_sets[-1].questions[0].text


# The client's own words


def test_other_stays_unclear_until_the_user_reviews_it(asked):
    project = apply(asked, "S1: 1X by phone only")
    point = find(project, "ordering")
    assert (point.status, point.value) == ("unclear", "by phone only")
    point.status = "confirmed"
    assert find(check_points(project), "ordering").status == "unclear"
    assert review(apply(asked, "S1: 1X by phone only"), "ordering").status == "confirmed"


@pytest.mark.parametrize(("words", "status"), [("5 March 2099", "confirmed"), ("in two weeks", "unclear"), ("maybe 5 March 2099", "unclear")])
def test_rules_also_read_the_clients_own_words(asked, words, status):
    assert review(apply(asked, f"S1: 5X {words}"), "deadline").status == status


def test_no_in_the_clients_own_words(asked):
    point = review(apply(asked, "S1: 1X no ordering on the website"), "ordering")
    assert (point.status, point.excluded, point.value) == ("confirmed", True, "")


def test_words_after_a_letter_need_a_review(asked):
    point = find(apply(asked, "S1: 1B but only on weekdays"), "ordering")
    assert (point.status, point.value) == ("unclear", "WhatsApp button (but only on weekdays)")


def test_other_without_words_stays_open(asked):
    project = apply(asked, "S1: 1X 2A")
    assert find(project, "ordering").evidence.quote == "Maybe online orders"
    assert find(project, "page_count").status == "confirmed"


def test_normal_sentence_is_linked_then_reviewed(asked):
    sentence = "Asha Rao gives the final yes."
    preview = preview_reply(asked, sentence)
    assert preview.changes == [] and preview.other_words == sentence and preview.project == asked
    approver = find(asked, "approver")
    project = apply(asked, sentence, approver.id)
    point = find(project, "approver")
    assert (point.status, point.value, point.evidence.reply_code) == ("unclear", sentence, "Client message")
    assert review(project, "approver").status == "confirmed"


def test_a_sentence_cannot_change_a_settled_point(asked):
    for point_id in (find(asked, "payment").id, "P999"):
        with pytest.raises(ReplyError, match="open point"):
            preview_reply(asked, "Yes, we want online payment", point_id)


def test_words_before_the_codes_are_shown(asked):
    assert preview_reply(asked, "We love it! S1: 1B").other_words == "We love it!"


# Replies that are refused


@pytest.mark.parametrize(
    "reply, message",
    [("S9: 1B", "no question set S9"), ("S1: 6B", "no question 6"), ("S1: 1D", "no option D"),
     ("S1: 2A 1A 1B", "two different answers"), ("  ", "paste the client")],
)
def test_bad_replies_are_refused(asked, reply, message):
    before = asked.model_dump()
    with pytest.raises(ReplyError, match=message):
        preview_reply(asked, reply)
    assert asked.model_dump() == before


def test_old_set_is_refused(asked):
    with pytest.raises(ReplyError, match="old set"):
        preview_reply(ask_next(asked), "S1: 1B")


def test_a_set_can_be_answered_in_parts(asked):
    first = apply(asked, "S1: 1B")
    assert first.question_sets[0].state == "open"
    with pytest.raises(ReplyError, match="Question 1 of S1 was already answered"):
        preview_reply(first, "S1: 1A")
    done = apply(first, "S1: 2A 3A 4A 5A")
    assert done.question_sets[0].state == "answered"
    assert (count(done, "confirmed"), count(done, "unclear"), count(done, "missing")) == (7, 0, 1)
    with pytest.raises(ReplyError, match="S1 was already answered"):
        preview_reply(done, "S1: 2B")


def test_late_answer_cannot_change_a_settled_point(asked):
    ordering = find(asked, "ordering")
    ordering.status = "confirmed"
    ordering.evidence = Evidence(source="request", quote="Must have a menu page")
    preview = preview_reply(check_points(asked), "S1: 1A 2A")
    assert "already settled" in preview.changes[0].note
    project = check_points(preview.project)
    assert not find(project, "ordering").excluded
    assert find(project, "page_count").status == "confirmed"


def test_answers_stay_confirmed_when_a_newer_set_is_made(asked):
    project = ask_next(apply(asked, "S1: 1B"))
    assert project.question_sets[0].state == "replaced"
    assert find(check_points(project), "ordering").status == "confirmed"


@pytest.mark.parametrize("change", [{"value": "Full online shop"}, {"excluded": True}])
def test_stored_reply_cannot_be_moved_to_another_value(asked, change):
    project = apply(asked, "S1: 1B")
    for name, value in change.items():
        setattr(find(project, "ordering"), name, value)
    assert find(check_points(project), "ordering").status == "unclear"


def test_stored_reply_cannot_claim_another_question(asked):
    project = apply(asked, "S1: 1B")
    pages = find(project, "page_count")
    pages.status, pages.value = "confirmed", "WhatsApp button"
    pages.evidence = Evidence(source="client_reply", quote="S1: 1B", reply_code="S1: 1B")
    assert find(check_points(project), "page_count").status == "unclear"
