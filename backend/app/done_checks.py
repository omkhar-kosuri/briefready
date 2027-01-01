"""Done-when Checks: one sentence for each confirmed item that says how to test it.

These are the user's words, never the client's, so they cannot change a label. A suggestion
from AI counts only after the user accepts it.
"""

import re
from typing import Literal

from .models import Model, Point, Project

# "A website with 5 pages" becomes "Number of pages: 5". Words such as "at most" stay, because they change the number.
ONLY_PAGES = re.compile(
    r"(?!.*\b(?:than|least|most|up\s+to|about|around|or|maximum|minimum|max|min)\b)[^\d]*?\b(?P<count>\d+|one|two|three|four|five|six|seven|eight|nine|ten)"
    r"(?:\s+|-)pages?\b[^\d]*", re.IGNORECASE
)


class DoneItem(Model):
    """A confirmed item and its check, as the page shows them."""

    point_id: str
    item: str
    text: str = ""
    state: Literal["none", "suggested", "changed", "accepted"] = "none"
    finished: bool = False


def words_of(point: Point) -> str:
    """The point as one line of the brief."""
    if not point.value:
        return point.title
    if point.key in ("features", "deliverable") and point.evidence and point.evidence.source == "request":
        # "Main features: contact form" says no more than "Contact form".
        return point.value[:1].upper() + point.value[1:]
    if point.key == "page_count" and (pages := ONLY_PAGES.fullmatch(point.value)):
        return f"{point.title}: {pages['count']}"
    # "Budget: Budget is 20,000 rupees" says it twice.
    repeated = re.match(rf"(?:(?:our|the|my)\s+)?{re.escape(point.title)}\s*(?:is|are|[:=])\s*(?=\S)", point.value, re.IGNORECASE)
    return f"{point.title}: {point.value[repeated.end() :] if repeated else point.value}"


def work_points(project: Project) -> list[Point]:
    """The confirmed things that must be made. Dates and rules are not work."""
    return [
        point for point in project.points
        if point.status == "confirmed" and not point.excluded and point.category in ("deliverable", "feature")
    ]


def recheck_done(project: Project) -> None:
    """Keep one check for each point. When the point says something else now, ask the user again."""
    points = {point.id: point for point in project.points}
    work = {point.id for point in work_points(project)}
    project.finished = [each for each in dict.fromkeys(project.finished) if each in work]
    newest = {check.point_id: check for check in project.done_checks if check.point_id in points}
    project.done_checks = list(newest.values())
    for check in project.done_checks:
        point = points[check.point_id]
        # An open point has no fixed words yet. Its check waits and is not shown.
        if point.status == "confirmed" and words_of(point) != check.item:
            check.accepted = False


def done_items(project: Project) -> list[DoneItem]:
    checks = {check.point_id: check for check in project.done_checks}
    items = []
    for point in work_points(project):
        item = DoneItem(point_id=point.id, item=words_of(point), finished=point.id in project.finished)
        if check := checks.get(point.id):
            item.text = check.text
            item.state = "accepted" if check.accepted else "suggested" if check.item == item.item else "changed"
        items.append(item)
    return items
