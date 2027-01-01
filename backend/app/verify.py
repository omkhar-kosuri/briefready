"""Rules that check every point. They may downgrade a label, never upgrade it.

Phase 2 checks only that the proof is real. Phase 4 adds the rules about meaning:
"maybe", vague words, "no", dates and conflicts.
"""

from . import replies
from .checklist import add_missing
from .models import Evidence, Point, Project

ORDER = {"confirmed": 0, "unclear": 1, "missing": 2}


def check_points(project: Project) -> Project:
    """Return a checked copy of the project."""
    project = project.model_copy(deep=True)
    for point in project.points:
        check_proof(point, project)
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
        point.status = "unclear"
        add_reason(point, "There are no client words behind this yet, so it cannot be Confirmed.")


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


def add_reason(point: Point, reason: str) -> None:
    if reason not in point.reasons:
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
