"""Chooses what to ask the client next."""

from .checklist import ALWAYS_OFFERED, WISHES, find_item
from .meaning import vague_problems
from .models import Option, Point, Project, Question, QuestionSet
from .replies import find_answer, is_about

QUESTIONS_PER_SET = 5
AFTER_CHECKLIST = 100  # points outside the checklist come last


def ask_next(project: Project, first: str = "") -> Project:
    """Return a copy of the project with a new question set. `first` is the id of a point to start with."""
    project = project.model_copy(deep=True)
    questions = open_questions(project)
    # The user pressed "Ask client" for one point, so its question leads.
    point = next((each for each in project.points if first and each.id == first), None)
    if point:
        questions.sort(key=lambda question: not is_about(question, point))
    questions = questions[:QUESTIONS_PER_SET]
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
        elif item and not (point.key in WISHES and point.evidence):
            question = Question(
                number=1, point_key=item.key, text=item.question, why_it_matters=item.why_it_matters,
                options=item.options + ALWAYS_OFFERED,
            )
            priority = item.priority
        else:
            question, priority = question_about_words(point), item.priority if item else AFTER_CHECKLIST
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
    # After an answer in free words, the value holds those words and the quote holds the whole reply.
    quote = shorten(point.value or point.evidence.quote) if point.evidence else ""
    words = f"You wrote “{quote}”" if quote else f"About “{point.title}”"
    # The title of a checklist item does not name the wish, so the answer must.
    is_wish = point.key in WISHES and bool(quote)
    yes, no = "Yes, include it", "No, leave it out"
    if is_wish:
        yes, no = f"Yes, include “{quote}”", f"No, leave out “{quote}”"
    text = f"{words}. Should we include this?"
    if point.category not in ("feature", "deliverable") or (is_wish and vague_problems(point, quote)):
        text = f"{words}. What exactly do you mean? To explain, reply X and your answer."
        yes = f"Please suggest something for “{quote}”" if is_wish else "Please suggest something"
    return Question(
        number=1,
        point_key=point.key,
        point_id=point.id,
        text=text[:300],
        why_it_matters="These words could mean different things.",
        options=[Option(letter="A", text=yes), Option(letter="B", text=no, excludes=True), *ALWAYS_OFFERED],
    )


def shorten(text: str) -> str:
    return text if len(text) <= 90 else text[:89] + "…"
