"""The Mistake Checker: a second AI look at the brief. It only warns.

Nothing here changes a point. Python refuses warnings without real client words, and removes
a warning when the point behind it changes. There is one look for each version of the brief.
"""

import hashlib
import json

from .clauses import plain
from .conflicts import adds_numbers
from .done_checks import words_of
from .llm.base import Extractor, FoundMistake, FoundMistakes
from .llm.prompt import build_mistakes_prompt
from .masking import mask, restore
from .meaning import ORDER_TO_AI, order_to_ai
from .models import MistakeWarning, Point, Project

MAX_WARNINGS = 10
MAX_MESSAGE = 300


def find_mistakes(project: Project, extractor: Extractor) -> Project:
    """Return a copy with new warnings. Call it with a checked project."""
    project = project.model_copy(deep=True)
    if project.mistake_check.current:
        return project  # the same brief would only use up AI calls
    lines = [describe(number, point) for number, point in enumerate(project.points, start=1)]
    system, message = build_mistakes_prompt(project.original_request, "\n".join(lines) or "No points yet.")
    message, originals = mask(message)
    answer = extractor.ask_twice(system, message, FoundMistakes)

    check = project.mistake_check
    check.version, check.current, check.warnings = version_of(project), True, []
    ignored = {identity(warning) for warning in check.ignored}
    for found in answer.mistakes:
        warning = to_warning(found, originals, project)
        if warning and identity(warning) not in ignored and len(check.warnings) < MAX_WARNINGS:
            check.warnings.append(warning)
            ignored.add(identity(warning))  # the same warning twice helps nobody
    return project


def describe(number: int, point: Point) -> str:
    label = point.status + (", not wanted" if point.excluded else "")
    line = f"{number}. [{label}] {one_line(words_of(point))}"
    if point.evidence:
        source = "client reply" if point.evidence.source == "client_reply" else "request"
        line += f" | {source}: {one_line(point.evidence.quote)}"
    return line


def to_warning(found: FoundMistake, originals: dict[str, str], project: Project) -> MistakeWarning | None:
    """Turn what AI said into a warning, or nothing when we cannot use it."""
    quote = restore(found.quote, originals).strip()
    message = one_line(restore(found.message, originals))
    if not quote or not message or len(message) > MAX_MESSAGE or ORDER_TO_AI.search(message):
        return None
    request = project.original_request
    if found.kind == "missed":
        place = request.find(quote)
        if place < 0 or is_covered(quote, project) or order_to_ai(plain(request), place):
            return None
        point_id, item = "", ""
    else:
        if not 1 <= found.point <= len(project.points):
            return None
        point = project.points[found.point - 1]
        reply = point.evidence.quote if point.evidence else ""
        # A point that is Missing or Unclear already asks for a look.
        if point.status != "confirmed" or (quote not in request and quote not in reply):
            return None
        point_id, item = point.id, state_of(point)
    known = " ".join([request, *(describe(0, point) for point in project.points)])
    if adds_numbers(message, f"two {known}"):  # "these two points" is fine
        return None
    return MistakeWarning(kind=found.kind, point_id=point_id, item=item, quote=quote, message=message)


def recheck_mistakes(project: Project) -> None:
    """Remove warnings that no longer fit, and note whether the brief has changed since the last look."""
    points = {point.id: point for point in project.points}

    def still_fits(warning: MistakeWarning) -> bool:
        if warning.kind == "missed":
            return warning.quote in project.original_request and not is_covered(warning.quote, project)
        point = points.get(warning.point_id)
        return point is not None and state_of(point) == warning.item

    check = project.mistake_check
    check.warnings = [warning for warning in check.warnings if still_fits(warning)]
    check.current = bool(check.version) and check.version == version_of(project)


def is_covered(quote: str, project: Project) -> bool:
    """Whether a point already holds these words, or most of them."""
    quote = quote.casefold()
    for point in project.points:
        known = point.evidence.quote.casefold() if point.evidence else ""
        if known and (quote in known or (known in quote and len(known) * 3 >= len(quote))):
            return True
    return False


def state_of(point: Point) -> str:
    return f"{point.status}{' not wanted' if point.excluded else ''}: {words_of(point)}"


def version_of(project: Project) -> str:
    """A short fingerprint. It is the same as long as the request and the points are the same."""
    facts = [[state_of(point), point.evidence.quote if point.evidence else ""] for point in project.points]
    text = json.dumps([project.original_request, sorted(facts)])
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def identity(warning: MistakeWarning) -> tuple[str, str, str]:
    return warning.kind, warning.point_id, warning.quote


def one_line(text: str) -> str:
    return " ".join(text.split())
