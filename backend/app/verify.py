"""Rules that check every point. They may downgrade a label, never upgrade it.

The order: is the proof real, what do the words mean, do two points disagree, what is missing.
"""

from . import replies
from .approval import recheck_approvals
from .checklist import add_missing, give_ids, load_checklist
from .clauses import Spans, find_breaks, plain
from .conflicts import DISAGREES, find_conflicts, merge_repeats
from .done_checks import recheck_done
from .mentions import settle_mentions
from .meaning import check_meaning, order_to_ai, placeholder, vague_note, warning_elsewhere
from .guard import add_rule_warnings
from .mistakes import recheck_mistakes
from .models import Evidence, Point, Project

ORDER = {"confirmed": 0, "unclear": 1, "missing": 2}


def check_points(project: Project) -> Project:
    """Return a checked copy of the project."""
    project = project.model_copy(deep=True)
    items = load_checklist(project.project_type)
    settle_mentions(project, [(item.key, item.category, item.title) for item in items if item.required])
    text = plain(project.original_request)
    breaks = find_breaks(text)
    disagreed = []
    for point in project.points:
        # The other point may be gone by now, so look for disagreements again.
        reasons = [reason for reason in point.reasons if not reason.startswith(DISAGREES)]
        if len(reasons) < len(point.reasons) and point.status == "unclear":
            disagreed.append(point)
        point.reasons = reasons
        # Without a position, we cannot be sure which of several equal words were meant.
        place_is_known = bool(point.evidence and point.evidence.start is not None)
        check_proof(point, project)
        check_words(point, text, breaks, place_is_known)
        check_own_words(point, project)
    project.points = merge_repeats(project.points)
    for point, reason in find_conflicts(project.points):
        make_unclear(point, reason)
    for point in disagreed:
        if not point.reasons and not point.awaiting_confirmation:
            add_reason(point, "The words that disagreed with this are gone. Ask the client, or add this point again as Confirmed.")
    add_missing(project)
    give_ids(project.points)
    project.points.sort(key=lambda point: ORDER[point.status])
    replace_stale_sets(project)
    recheck_done(project)
    recheck_approvals(project)
    recheck_mistakes(project)
    add_rule_warnings(project)
    return project


def check_proof(point: Point, project: Project) -> None:
    if point.status == "missing":
        point.evidence = None
        return
    if point.evidence and not proof_is_real(point.evidence, point, project):
        point.evidence = None
        add_reason(point, "The quoted words were not found, so the quote was removed.")
    if point.status == "confirmed" and point.evidence is None:
        make_unclear(point, "There are no client words behind this yet, so it cannot be Confirmed.")


def check_words(point: Point, text: str, breaks: Spans, place_is_known: bool) -> None:
    """Check what the words in the request mean."""
    if point.evidence is None or point.evidence.source != "request":
        return
    for problem in check_meaning(point, text, breaks, point.evidence.start, point.evidence.end):
        make_unclear(point, problem)
    if order := order_to_ai(text, point.evidence.start):
        make_unclear(point, f"This stands after “{order}”, which is an order to an AI. Ask the client if it is true.")
    if fake := placeholder(point.evidence.quote):
        make_unclear(point, f"“{fake}” looks like placeholder text, so this is not decided.")
    if not place_is_known:
        if warning := warning_elsewhere(point, text, breaks):
            make_unclear(point, warning)
    if note := vague_note(point):
        add_reason(point, note)


def proof_is_real(evidence: Evidence, point: Point, project: Project) -> bool:
    if evidence.source == "client_reply":
        return replies.supports(point, project)
    start = find_quote(evidence.quote, project.original_request, evidence.start)
    if start is None:
        return False
    evidence.start, evidence.end = start, start + len(evidence.quote)
    evidence.reply_code = None
    return True


def find_quote(quote: str, request: str, hint: int | None) -> int | None:
    """Find the quote. The hint matters when the same words appear twice."""
    if not quote.strip():
        return None
    if hint is not None and hint >= 0 and request.startswith(quote, hint):
        return hint
    start = request.find(quote)
    return None if start == -1 else start


def check_own_words(point: Point, project: Project) -> None:
    """A chosen letter has a fixed meaning, but free words in a reply need the same rules."""
    if point.evidence is None or point.evidence.source != "client_reply":
        return
    words = plain(replies.own_words(point, project))
    if words:
        for problem in check_meaning(point, words, find_breaks(words), 0, len(words)):
            make_unclear(point, problem)


def make_unclear(point: Point, reason: str) -> None:
    """The only place where a rule changes a label, and it can only go down."""
    point.status = "unclear"
    add_reason(point, reason)


def add_reason(point: Point, reason: str) -> None:
    # A point holds at most 20 reasons of 300 characters.
    reason = reason[:300]
    if reason not in point.reasons and len(point.reasons) < 20:
        point.reasons.append(reason)


def replace_stale_sets(project: Project) -> None:
    """Close an open set when none of its unanswered questions is needed any more.

    A single question that was settled another way is skipped when the reply arrives.
    """
    for question_set in project.question_sets:
        unanswered = [question for question in question_set.questions if not question.answer]
        if question_set.state == "open" and not any(replies.find_point(project, each) for each in unanswered):
            question_set.state = "answered" if not unanswered else "replaced"
