"""Lists what extra work means for the project. The developer and the client see the same list."""

from typing import Literal

from .models import Model, Option, Project, Question

State = Literal["offered", "waiting", "discussing", "agreed", "declined"]


class Consequence(Model):
    point_key: str
    code: str  # where it was chosen, for example "S1: 1C"
    feature: str
    consequence: str
    scope: str
    state: State


def list_consequences(project: Project) -> list[Consequence]:
    """Read the question sets in order, because a later set asks for a clear yes."""
    found: list[Consequence] = []
    for question_set in project.question_sets:
        for question in question_set.questions:
            if question.confirms:
                settle(found, question)
                continue
            for option in question.options:
                is_offered = question_set.state == "open" and not question.answer
                if option.adds_work and (is_offered or question.answer == option.letter):
                    code = f"S{question_set.number}: {question.number}{option.letter}"
                    found.append(describe(question, option, code, "offered" if is_offered else "waiting"))
    return [each for each in found if still_true(each, project)]


def describe(question: Question, option: Option, code: str, state: State) -> Consequence:
    return Consequence(
        point_key=question.point_key, code=code, feature=option.text,
        consequence=option.consequence, scope=option.scope, state=state,
    )


def settle(found: list[Consequence], question: Question) -> None:
    """Use the answer to "This adds work. Go ahead?" for the newest choice it is about."""
    about = [each for each in found if each.point_key == question.point_key and each.state in ("waiting", "discussing")]
    answers: dict[str, State] = {"A": "agreed", "B": "declined", "X": "discussing"}
    if about and question.answer in answers:
        about[-1].state = answers[question.answer]


def still_true(each: Consequence, project: Project) -> bool:
    """The developer can remove a point or settle it another way. Then the choice no longer counts."""
    points = [point for point in project.points if point.key == each.point_key]
    if each.state == "waiting":
        return any(point.awaiting_confirmation for point in points)
    if each.state in ("agreed", "discussing"):
        return any(point.evidence and point.evidence.source == "client_reply" for point in points)
    return True
