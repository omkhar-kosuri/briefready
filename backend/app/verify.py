"""Rules that check every point. They may downgrade a label, never upgrade it.

The order: is the proof real, what do the words mean, do two points disagree, what is missing.
"""

from . import replies
from .checklist import add_missing
from .clauses import Spans, find_breaks, plain
from .conflicts import find_conflicts, merge_repeats
from .meaning import check_meaning, vague_note, warning_elsewhere
from .models import Evidence, Point, Project

ORDER = {"confirmed": 0, "unclear": 1, "missing": 2}


def check_points(project: Project) -> Project:
    """Return a checked copy of the project."""
    project = project.model_copy(deep=True)
    text = plain(project.original_request)
    breaks = find_breaks(text)
    for point in project.points:
        # Without a position, we cannot be sure which of several equal words were meant.
        place_is_known = bool(point.evidence and point.evidence.start is not None)
        check_proof(point, project)
        check_words(point, text, breaks, place_is_known)
    project.points = merge_repeats(project.points)
    for point, reason in find_conflicts(project.points):
        make_unclear(point, reason)
    add_missing(project)
    give_ids(project.points)
    project.points.sort(key=lambda point: ORDER[point.status])
    replace_stale_sets(project)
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
    """A Reply Code has a fixed meaning, so only words from the request are checked."""
    if point.evidence is None or point.evidence.source != "request":
        return
    for problem in check_meaning(point, text, breaks):
        make_unclear(point, problem)
    if not place_is_known:
        if warning := warning_elsewhere(point, text, breaks):
            make_unclear(point, warning)
    if note := vague_note(point):
        add_reason(point, note)


def proof_is_real(evidence: Evidence, point: Point, project: Project) -> bool:
    if evidence.source == "client_reply":
        return replies.supports(evidence, point, project)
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


def make_unclear(point: Point, reason: str) -> None:
    """The only place where a rule changes a label, and it can only go down."""
    point.status = "unclear"
    add_reason(point, reason)


def add_reason(point: Point, reason: str) -> None:
    # A point holds at most 20 reasons of 300 characters.
    reason = reason[:300]
    if reason not in point.reasons and len(point.reasons) < 20:
        point.reasons.append(reason)


def give_ids(points: list[Point]) -> None:
    used = [int(point.id[1:]) for point in points if point.id[1:].isdecimal()]
    next_number = max(used, default=0) + 1
    for point in points:
        if not point.id:
            point.id = f"P{next_number}"
            next_number += 1


def replace_stale_sets(project: Project) -> None:
    """Close an open set when its point was removed or settled another way.

    Otherwise a late reply could change something the user has already decided.
    """
    open_keys = {point.key for point in project.points if point.status != "confirmed"}
    for question_set in project.question_sets:
        if question_set.state == "open" and any(
            question.point_key not in open_keys for question in question_set.questions
        ):
            question_set.state = "replaced"
