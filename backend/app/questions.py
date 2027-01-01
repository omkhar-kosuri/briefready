"""Chooses what to ask the client next."""

from .checklist import ALWAYS_OFFERED, find_item
from .models import Project, Question, QuestionSet

# One question for now. Phase 5 raises this to five.
QUESTIONS_PER_SET = 1


def ask_next(project: Project) -> Project:
    """Return a copy of the project with a new question set, if anything can be asked."""
    project = project.model_copy(deep=True)
    items = askable_items(project)[:QUESTIONS_PER_SET]
    if not items:
        return project
    for old_set in project.question_sets:
        if old_set.state == "open":
            old_set.state = "replaced"
    questions = [
        Question(
            number=number,
            point_key=item.key,
            text=item.question,
            why_it_matters=item.why_it_matters,
            options=item.options + ALWAYS_OFFERED,
        )
        for number, item in enumerate(items, start=1)
    ]
    next_number = max((old.number for old in project.question_sets), default=0) + 1
    project.question_sets.append(QuestionSet(number=next_number, questions=questions))
    return project


def askable_items(project: Project):
    """Open points that have a question, least asked first and then by priority."""
    asked = [
        question.point_key
        for question_set in project.question_sets
        if question_set.state == "answered"
        for question in question_set.questions
    ]
    items = [
        item
        for point in project.points
        if point.status != "confirmed" and not point.awaiting_confirmation
        if (item := find_item(project.project_type, point.key))
    ]
    # Counting earlier answers stops "Not sure" from bringing back the same question at once.
    return sorted(items, key=lambda item: (asked.count(item.key), item.priority))
