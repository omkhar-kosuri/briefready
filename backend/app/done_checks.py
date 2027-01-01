"""Done-when Checks: one sentence for each confirmed item that says how to test it.

These are the user's words, never the client's, so they cannot change a label. A suggestion
from AI counts only after the user accepts it.
"""

from typing import Literal

from .models import Model, Point, Project


class DoneItem(Model):
    """A confirmed item and its check, as the page shows them."""

    point_id: str
    item: str
    text: str = ""
    state: Literal["none", "suggested", "changed", "accepted"] = "none"
    finished: bool = False


def words_of(point: Point) -> str:
    return f"{point.title}: {point.value}" if point.value else point.title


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
