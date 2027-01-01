"""Reads Reply Codes such as "S1: 1B" and works out what they change.

Phase 2 reads one answer at a time. Phase 5 adds several answers and normal sentences.
"""

import re

from .conflicts import MANY_ANSWERS
from .models import Evidence, Model, Option, Point, Project, Question, QuestionSet, Status

MAX_REPLY = 1_000
EXAMPLE = 'Use a code like "S1: 1B".'

# Set number, a separator, question number, letter, then any words that follow.
CODE = re.compile(
    r"\s*S\s*([0-9]{1,3})\s*[:,.\s-]\s*([0-9]{1,2})\s*([A-Z])(?![A-Z])[\s,.:]*(.*)",
    re.IGNORECASE | re.DOTALL,
)


class ReplyError(ValueError):
    """A reply we cannot use. The message is written for the user."""


class Change(Model):
    title: str
    before: Status
    after: Status
    excluded: bool
    value: str
    note: str


class ReplyPreview(Model):
    change: Change
    project: Project  # how the project will look if the user presses Apply


def preview_reply(project: Project, reply: str) -> ReplyPreview:
    """Work on a copy, so nothing changes until the user presses Apply."""
    project = project.model_copy(deep=True)
    set_number, question_number, letter, words = read_code(reply)
    question_set = find_open_set(project, set_number)
    question = find_question(question_set, question_number)
    option = find_option(question, letter)
    if words and letter != "X":
        raise ReplyError("This version reads one answer at a time. " + EXAMPLE)
    point = find_point(project, question)

    before = point.status
    code = f"S{set_number}: {question_number}{letter}"
    note = answer_point(point, option, words, Evidence(source="client_reply", quote=reply.strip(), reply_code=code))
    question_set.state = "answered"
    if point.status == "confirmed" and drop_older_answers(project, point):
        note += " It replaces what the request said about this."
    change = Change(
        title=point.title,
        before=before,
        after=point.status,
        excluded=point.excluded,
        value=point.value,
        note=note,
    )
    return ReplyPreview(change=change, project=project)


def drop_older_answers(project: Project, answered: Point) -> bool:
    """When the request disagreed with itself, the client's new answer settles it."""
    if answered.key in MANY_ANSWERS:
        return False
    kept = [point for point in project.points if point is answered or point.key != answered.key]
    dropped = len(kept) < len(project.points)
    project.points = kept
    return dropped


def read_code(reply: str) -> tuple[int, int, str, str]:
    match = CODE.fullmatch(reply)
    if not match:
        if re.match(r"\s*[0-9]+\s*[A-Z]\b", reply, re.IGNORECASE):
            raise ReplyError("The set number is missing. " + EXAMPLE)
        raise ReplyError("No Reply Code could be read here. " + EXAMPLE)
    set_number, question_number, letter, words = match.groups()
    return int(set_number), int(question_number), letter.upper(), words.strip()


def find_open_set(project: Project, number: int) -> QuestionSet:
    question_set = next((each for each in project.question_sets if each.number == number), None)
    if question_set is None:
        raise ReplyError(f"There is no question set S{number}.")
    if question_set.state == "replaced":
        raise ReplyError(f"S{number} is an old set. Nothing was changed. Please use the newest questions.")
    if question_set.state == "answered":
        raise ReplyError(f"S{number} was already answered. Nothing was changed.")
    return question_set


def find_question(question_set: QuestionSet, number: int) -> Question:
    question = next((each for each in question_set.questions if each.number == number), None)
    if question is None:
        raise ReplyError(f"S{question_set.number} has no question {number}.")
    return question


def find_option(question: Question, letter: str) -> Option:
    option = next((each for each in question.options if each.letter == letter), None)
    if option is None:
        raise ReplyError(f"Question {question.number} has no option {letter}.")
    return option


def find_point(project: Project, question: Question) -> Point:
    point = next(
        (each for each in project.points if each.key == question.point_key and each.status != "confirmed"),
        None,
    )
    if point is None:
        raise ReplyError("This question is already settled. Nothing was changed.")
    return point


def answer_point(point: Point, option: Option, words: str, evidence: Evidence) -> str:
    """Update the point and return a sentence that explains what happened."""
    if option.letter == "N":
        note = "The client is not sure yet, so this stays open."
        point.reasons = [note]
        return note

    point.evidence = evidence
    point.excluded = option.excludes
    if option.letter == "X":
        note = "The client gave another answer. Please review it."
        point.status, point.value = "unclear", words
        point.reasons = [note]
        return note

    point.value = option.text
    if option.adds_work:
        note = f"Awaiting client confirmation. This adds work: {option.scope}."
        point.status, point.awaiting_confirmation = "unclear", True
        point.reasons = [note]
        return note

    point.status, point.reasons = "confirmed", []
    return "The client chose this answer."


def supports(evidence: Evidence, point: Point, project: Project) -> bool:
    """Check that a stored reply code really belongs to this point and its value."""
    try:
        set_number, question_number, letter, words = read_code(evidence.quote)
    except ReplyError:
        return False
    for question_set in project.question_sets:
        if question_set.number != set_number or question_set.state != "answered":
            continue
        for question in question_set.questions:
            if question.number != question_number or question.point_key != point.key:
                continue
            for option in question.options:
                if option.letter == letter:
                    return reply_matches(point, option, words)
    return False


def reply_matches(point: Point, option: Option, words: str) -> bool:
    if option.letter == "X":
        return point.status != "confirmed" and point.value == words
    if option.letter == "N" or (option.adds_work and point.status == "confirmed"):
        return False
    return point.value == option.text and point.excluded == option.excludes
