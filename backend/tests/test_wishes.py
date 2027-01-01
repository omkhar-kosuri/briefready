"""An open wish of the client must not disappear because of an answer about something else."""

import pytest

from app.brief import build_brief
from app.models import Project
from app.questions import ask_next, open_questions
from app.replies import preview_reply
from app.verify import check_points

from .conftest import quoted

YOGA = "We need a website. People must see our class times. Maybe they can also book online. It must be easy to use."


def wish(quote="book online", key="features", status="unclear"):
    return quoted(key, "deliverable" if key == "deliverable" else "feature", "Main features", quote, status)


def asked(*points, text=YOGA, kind="website"):
    return ask_next(check_points(Project(original_request=text, project_type=kind, points=list(points))))


def questions(project):
    return {question.text: question.number for question in project.question_sets[-1].questions}


def answer(project, text, letter):
    if not any(text in question for question in questions(project)):
        project = ask_next(project)  # five questions at a time
    number = next(number for question, number in questions(project).items() if text in question)
    reply = f"S{project.question_sets[-1].number}: {number}{letter}"
    return check_points(preview_reply(project, reply).project)


def brief_text(project):
    return "\n".join(f"{s.title}: {line.text} {line.proof}" for s in build_brief(project).sections for line in s.lines)


def test_the_question_is_about_the_wish_itself():
    project = asked(wish("class times", status="confirmed"), wish())
    assert "You wrote “book online”. Should we include this?" in questions(project)
    assert "What must visitors be able to do first?" not in questions(project)


def test_answers_about_other_things_keep_the_wish_open():
    project = asked(wish("class times", status="confirmed"), wish())
    for other in ("How many pages", "Who will write", "Who will provide", "When must", "final yes"):
        project = answer(project, other, "A")
    assert "Main features (Unclear): To be confirmed “book online”" in brief_text(project)
    assert "class times" in brief_text(project)


@pytest.mark.parametrize(
    ("letter", "line"),
    [("A", "Features: Main features: Yes, include “book online”"),
     ("B", "Not included: Main features: No, leave out “book online”")],
)
def test_the_clients_words_stay_in_the_brief_after_the_answer(letter, line):
    done = answer(asked(wish()), "book online", letter)
    assert line in brief_text(done)
    assert brief_text(check_points(done)) == brief_text(done)


def test_two_wishes_get_a_question_each():
    project = answer(asked(wish("see our class times"), wish()), "class times", "A")
    assert "include “see our class times”" in brief_text(project)
    assert "Main features (Unclear): To be confirmed “book online”" in brief_text(project)


def test_a_yes_cannot_confirm_a_vague_wish():
    project = asked(wish("easy to use"))
    assert any(text.startswith("You wrote “easy to use”. What exactly do you mean?") for text in questions(project))


def test_own_words_are_not_replaced_by_the_next_question():
    project = asked(wish())
    number = questions(project)["You wrote “book online”. Should we include this?"]
    project = check_points(preview_reply(project, f"S1: {number}X only the yoga courses").project)
    assert "You wrote “only the yoga courses”. Should we include this?" in [question.text for question in open_questions(project)]


def test_when_the_only_deliverable_is_refused_we_still_ask_what_to_make():
    text = "Maybe a flyer for the fair."
    project = answer(asked(wish("a flyer", "deliverable"), text=text, kind="general"), "a flyer", "B")
    assert "What should you receive at the end?" in questions(ask_next(project))
    assert "No, leave out “a flyer”" in brief_text(project)


def test_other_checklist_questions_stay_as_they_were(bakery):
    assert "How should customers order?" in questions(ask_next(bakery))
