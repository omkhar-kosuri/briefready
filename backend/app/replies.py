"""Works out what a client's reply changes. Nothing is final until the user presses Apply."""

from typing import Literal

from .checklist import add_missing, give_ids
from .conflicts import MANY_ANSWERS
from .models import Evidence, Model, Option, Point, Project, Question, QuestionSet, Status
from .reply_codes import Answer, ReplyError, read_codes

MAX_REPLY = 2_000
# The label for a normal sentence that the user linked to a point.
MESSAGE = "Client message"


class Change(Model):
    point_id: str
    title: str
    before: Status
    after: Status
    excluded: bool
    value: str
    note: str
    # Filled in when the answer adds work.
    consequence: str = ""
    scope: str = ""


class ReplyPreview(Model):
    changes: list[Change]
    # Words that belong to no question. The user can link them to a point.
    other_words: str
    project: Project  # how the project will look if the user presses Apply


def preview_reply(project: Project, reply: str, point_id: str = "") -> ReplyPreview:
    """Work on a copy, so nothing changes until the user presses Apply."""
    project = project.model_copy(deep=True)
    if not reply.strip():
        raise ReplyError("Please paste the client's reply first.")
    codes = read_codes(reply, lambda number: question_numbers(project, number))
    if codes is None:
        changes = [link_sentence(project, reply.strip(), point_id)] if point_id else []
        return ReplyPreview(changes=changes, other_words="" if point_id else reply.strip(), project=project)

    question_set = find_open_set(project, codes.set_number)
    # Check every answer before changing anything.
    pairs = [(answer, *find_option(question_set, answer)) for answer in codes.answers]
    changes = [
        apply_answer(project, question_set, question, option, answer, reply.strip())
        for answer, question, option in pairs
    ]
    if all(question.answer for question in question_set.questions):
        question_set.state = "answered"
    return ReplyPreview(changes=changes, other_words=codes.other_words, project=project)


def show_result(preview: ReplyPreview) -> None:
    """The rules run after the answers are filled in, so show what they decided."""
    points = {point.id: point for point in preview.project.points}
    for change in preview.changes:
        if point := points.get(change.point_id):
            change.after, change.excluded, change.value = point.status, point.excluded, point.value


# Finding things


def question_numbers(project: Project, set_number: int) -> list[int]:
    return [
        question.number
        for question_set in project.question_sets
        if question_set.number == set_number
        for question in question_set.questions
    ]


def find_open_set(project: Project, number: int) -> QuestionSet:
    question_set = next((each for each in project.question_sets if each.number == number), None)
    if question_set is None:
        raise ReplyError(f"There is no question set S{number}.")
    if question_set.state == "replaced":
        raise ReplyError(f"S{number} is an old set. Nothing was changed. Please use the newest questions.")
    if question_set.state == "answered":
        raise ReplyError(f"S{number} was already answered. Nothing was changed.")
    return question_set


def find_option(question_set: QuestionSet, answer: Answer) -> tuple[Question, Option]:
    question = next((each for each in question_set.questions if each.number == answer.question), None)
    if question is None:
        raise ReplyError(f"S{question_set.number} has no question {answer.question}.")
    if question.answer:
        raise ReplyError(f"Question {question.number} of S{question_set.number} was already answered. Nothing was changed.")
    option = next((each for each in question.options if each.letter == answer.letter), None)
    if option is None:
        raise ReplyError(f"Question {question.number} has no option {answer.letter}.")
    return question, option


def is_about(question: Question, point: Point) -> bool:
    """Points outside the checklist all have the key "custom", so they are found by id."""
    return question.point_id == point.id if question.point_id else question.point_key == point.key


def find_point(project: Project, question: Question) -> Point | None:
    """The open point for this question, or nothing when it was settled in another way."""
    found = [
        point for point in project.points
        if is_about(question, point) and point.status != "confirmed"
        and point.awaiting_confirmation == bool(question.confirms)
    ]
    # A general question is for the point without client words, so it does not replace a wish.
    return min(found, key=lambda point: point.evidence is not None, default=None)


# Changing points


def apply_answer(
    project: Project, question_set: QuestionSet, question: Question, option: Option, answer: Answer, reply: str
) -> Change:
    question.answer = option.letter
    if question.point_key in project.not_needed and option.letter != "N":
        # The user ruled this out, but now the client answers, and the client's words count more.
        project.not_needed.remove(question.point_key)
        add_missing(project)
        give_ids(project.points)
    point = find_point(project, question)
    if point is None:
        return Change(
            point_id="", title=question.text, before="confirmed", after="confirmed", excluded=False, value="",
            note="This was already settled in another way, so the answer is not used.",
        )
    before = point.status
    code = f"S{question_set.number}: {question.number}{option.letter}"
    evidence = Evidence(source="client_reply", quote=reply, reply_code=code)
    note = answer_point(point, question, option, answer.words, evidence)
    if point.status == "confirmed" and drop_older_answers(project, point):
        note += " It replaces what the request said about this."
    change = Change(
        point_id=point.id, title=point.title, before=before, after=point.status,
        excluded=point.excluded, value=point.value, note=note,
    )
    if point.awaiting_confirmation:
        change.consequence, change.scope = option.consequence, option.scope
    return change


def answer_point(point: Point, question: Question, option: Option, words: str, evidence: Evidence) -> str:
    """Update the point and return a sentence that explains what happened."""
    if option.letter == "N" or (option.letter == "X" and not words):
        note = "The client is not sure yet, so this stays open."
        if option.letter == "X":
            note = "The client chose Other but did not say what, so this stays open."
        if words:
            note = f"The client is not sure yet and wrote: {words}"[:300]
        if note not in point.reasons:
            point.reasons.append(note)
        return note

    point.awaiting_confirmation = point.reviewed_by_user = False
    if question.confirms and option.letter == "B" and not words:
        note = f"The client said no to this: {question.confirms}"[:300]
        # The question is open again, and the next set can ask it.
        point.status, point.value, point.excluded, point.evidence = "unclear", "", False, None
        point.reasons = [note]
        return note

    kind, value = meaning_of(question, option, words)
    point.value, point.excluded, point.evidence = value, option.excludes, evidence
    if kind == "review":
        note = "The client used their own words. Read them in 2 Review, and mark the point Confirmed if they are clear."
        point.status = "unclear"
    elif kind == "waiting":
        note = f"Awaiting client confirmation. This adds work: {option.scope or option.text}."[:300]
        point.status, point.awaiting_confirmation = "unclear", True
    else:
        note = "The client chose this answer."
        point.status = "confirmed"
    point.reasons = [] if kind == "settled" else [note]
    return note


def meaning_of(question: Question, option: Option, words: str) -> tuple[Literal["review", "waiting", "settled"], str]:
    """Say what an answer does, and which value it gives."""
    if option.letter == "X":
        return "review", words
    value = question.confirms if question.confirms and option.letter == "A" else option.text
    if words:
        value = f"{value} ({words})"  # for example "WhatsApp button (but only on weekdays)"
    if option.adds_work:
        return "waiting", value
    return ("review" if words else "settled"), value


def link_sentence(project: Project, sentence: str, point_id: str) -> Change:
    """Use a normal sentence for the point the user chose. It still needs a review."""
    point = next((each for each in project.points if each.id == point_id), None)
    if point is None or point.status == "confirmed":
        raise ReplyError("Please choose an open point.")
    before = point.status
    note = "Read these words in 2 Review, and mark the point Confirmed if they are clear."
    point.status, point.value, point.excluded = "unclear", sentence, False
    point.awaiting_confirmation = point.reviewed_by_user = False
    point.evidence = Evidence(source="client_reply", quote=sentence, reply_code=MESSAGE)
    point.reasons = [note]
    return Change(
        point_id=point.id, title=point.title, before=before, after="unclear", excluded=False, value=sentence, note=note
    )


def drop_older_answers(project: Project, answered: Point) -> bool:
    """When the request disagreed with itself, the client's new answer settles it."""
    if answered.key in MANY_ANSWERS:
        return False
    kept = [point for point in project.points if point is answered or point.key != answered.key]
    dropped = len(kept) < len(project.points)
    project.points = kept
    return dropped


# Checking stored answers


def own_words(point: Point, project: Project) -> str:
    """The client's free words behind a point, or nothing when they only chose an option."""
    if point.evidence.reply_code == MESSAGE:
        return point.evidence.quote
    found = find_answer(point, project)
    return found[2].words if found else ""


def find_answer(point: Point, project: Project) -> tuple[Question, Option, Answer] | None:
    """Read the stored reply again and find the answer that belongs to this point."""
    try:
        codes = read_codes(point.evidence.quote, lambda number: question_numbers(project, number))
    except ReplyError:
        return None
    for question_set in project.question_sets if codes else []:
        if question_set.number != codes.set_number:
            continue
        for question in question_set.questions:
            for answer in codes.answers:
                code = f"S{codes.set_number}: {answer.question}{answer.letter}"
                if (
                    question.number == answer.question
                    and question.answer == answer.letter
                    and is_about(question, point)
                    and point.evidence.reply_code == code
                ):
                    for option in question.options:
                        if option.letter == answer.letter:
                            return question, option, answer
    return None


def supports(point: Point, project: Project) -> bool:
    """Check that a stored reply really belongs to this point and its value."""
    if point.evidence.reply_code == MESSAGE:
        kind, value, excludes = "review", point.evidence.quote, False
    elif found := find_answer(point, project):
        question, option, answer = found
        if option.letter == "N":
            return False
        kind, value = meaning_of(question, option, answer.words)
        excludes = option.excludes
    else:
        return False

    if point.status == "confirmed" and (kind == "waiting" or (kind == "review" and not point.reviewed_by_user)):
        return False
    if kind == "review" and point.excluded and not point.value:
        return True  # the rule about "no" turned the client's words into an exclusion
    return point.value == value and point.excluded == excludes
