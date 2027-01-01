"""Chooses what to ask the client next."""

from .checklist import ALWAYS_OFFERED, find_item
from .models import Option, Point, Project, Question, QuestionSet
from .replies import find_answer, is_about

QUESTIONS_PER_SET = 5
AFTER_CHECKLIST = 100  # points outside the checklist come last


def ask_next(project: Project) -> Project:
    """Return a copy of the project with a new question set, if anything can be asked."""
    project = project.model_copy(deep=True)
    questions = open_questions(project)[:QUESTIONS_PER_SET]
    if not questions:
        return project
    for old_set in project.question_sets:
        if old_set.state == "open":
            old_set.state = "replaced"
    for number, question in enumerate(questions, start=1):
        question.number = number
    next_number = max((old.number for old in project.question_sets), default=0) + 1
    project.question_sets.append(QuestionSet(number=next_number, questions=questions))
    return project


def open_questions(project: Project) -> list[Question]:
    """One question for each open point. Agreed extra work first, then by priority."""
    found = {}
    for point in project.points:
        if point.status == "confirmed":
            continue
        item = find_item(project.project_type, point.key)
        if point.awaiting_confirmation:
            question, priority = confirmation_question(point, project), 0
        elif item:
            question = Question(
                number=1, point_key=item.key, text=item.question, why_it_matters=item.why_it_matters,
                options=item.options + ALWAYS_OFFERED,
            )
            priority = item.priority
        else:
            question, priority = question_about_words(point), AFTER_CHECKLIST
        # Counting earlier answers stops "Not sure" from bringing back the same question at once.
        order = (times_answered(question, point, project), priority)
        # Two points can share a checklist question, which is then asked once.
        found.setdefault((question.point_key, question.point_id, question.confirms), (order, question))
    return [question for _, question in sorted(found.values(), key=lambda pair: pair[0])]


def times_answered(question: Question, point: Point, project: Project) -> int:
    return sum(
        bool(old.answer) and is_about(old, point) and bool(old.confirms) == bool(question.confirms)
        for question_set in project.question_sets
        for old in question_set.questions
    )


def confirmation_question(point: Point, project: Project) -> Question:
    """Ask the client to agree before extra work is added to the brief."""
    answer = find_answer(point, project)
    scope = answer[1].scope if answer else ""
    return Question(
        number=1,
        point_key=point.key,
        text=f"{point.title}: {shorten(point.value)}. This adds work: {scope or 'extra work'}. Go ahead?"[:300],
        why_it_matters="Extra work needs a clear yes before it goes into the brief.",
        options=[Option(letter="A", text="Yes"), Option(letter="B", text="No"), *ALWAYS_OFFERED],
        confirms=point.value,
    )


def question_about_words(point: Point) -> Question:
    """For a point that no checklist question fits, ask about the client's own words."""
    words = f"You wrote “{shorten(point.evidence.quote)}”" if point.evidence else f"About “{point.title}”"
    if point.category in ("feature", "deliverable"):
        text = f"{words}. Should we include this?"
        first = Option(letter="A", text="Yes, include it")
    else:
        text = f"{words}. What exactly do you mean? To explain, reply X and your answer."
        first = Option(letter="A", text="Please suggest something")
    return Question(
        number=1,
        point_key=point.key,
        point_id=point.id,
        text=text[:300],
        why_it_matters="These words could mean different things.",
        options=[first, Option(letter="B", text="No, leave it out", excludes=True), *ALWAYS_OFFERED],
    )


def shorten(text: str) -> str:
    return text if len(text) <= 90 else text[:89] + "…"
