"""Builds the brief. Facts come from Confirmed points only.

The user can reword any line. An edit changes the wording, never the label behind it, and
the brief always says which lines were edited.
"""

from .checklist import find_item
from .done_checks import DoneItem, done_items, words_of, work_points
from .models import BriefEdit, Evidence, Model, Point, Project

OPEN = "To be confirmed"
SECTION_FOR = {
    "deliverable": "Deliverables",
    "feature": "Features",
    "constraint": "Constraints",
    "style": "Constraints",
    "other": "Constraints",
    "date": "Dates",
    "responsibility": "Responsibilities",
}


class Line(Model):
    id: str
    text: str
    proof: str = ""
    confirmed: bool = False
    before_edit: str = ""  # our own line, when the user has reworded it


class Section(Model):
    title: str
    lines: list[Line]


class Brief(Model):
    open_count: int
    ready_to_quote: bool
    sections: list[Section]
    # Edits whose line has changed or gone. They are kept, because the user wrote them.
    old_edits: list[BriefEdit]
    done: list[DoneItem]


def build_brief(project: Project) -> Brief:
    confirmed = [point for point in project.points if point.status == "confirmed"]
    still_open = [point for point in project.points if point.status != "confirmed"]
    wanted = [point for point in confirmed if not point.excluded]
    excluded = [fact(point) for point in confirmed if point.excluded]
    work = [fact(point) for point in work_points(project)]

    def section(title: str, lines: list[Line], empty: str = OPEN) -> Section:
        return Section(title=title, lines=lines or [Line(id=title, text=empty)])

    def points_section(title: str) -> Section:
        lines = [fact(point) for point in wanted if SECTION_FOR[point.category] == title]
        lines += [
            Line(id=f"{point.id}:open", text=f"{point.title}: {OPEN}")
            for point in still_open
            if SECTION_FOR[point.category] == title
        ]
        return section(title, lines)

    sections = [
        section("Summary", [], f"{project.project_type.capitalize()} project"),
        points_section("Deliverables"),
        points_section("Features"),
        section("Not included", excluded + not_needed_lines(project), "Nothing confirmed"),
        points_section("Constraints"),
        points_section("Dates"),
        points_section("Responsibilities"),
        section("Open points", [open_line(point) for point in still_open], "None"),
        section("Checklist", work),
    ]
    return Brief(
        open_count=len(still_open),
        ready_to_quote=not still_open,
        old_edits=apply_edits(sections, project.brief_edits),
        sections=sections,
        done=done_items(project),
    )


def apply_edits(sections: list[Section], edits: list[BriefEdit]) -> list[BriefEdit]:
    """Put the user's wording in place and return the edits that no longer fit."""
    used = set()
    by_line = {(edit.line_id, edit.before): edit for edit in edits}
    # The same point can appear twice, for example under Features and in the Checklist.
    for line in [line for section in sections for line in section.lines]:
        if edit := by_line.get((line.id, line.text)):
            used.add((edit.line_id, edit.before))
            line.before_edit, line.text = line.text, edit.text
    return [edit for edit in edits if (edit.line_id, edit.before) not in used]


def fact(point: Point) -> Line:
    # An edit must not survive when "wanted" becomes "not wanted", so the two have their own ids.
    line_id = f"{point.id}:no" if point.excluded else point.id
    return Line(id=line_id, text=words_of(point), proof=proof(point.evidence), confirmed=True)


def open_line(point: Point) -> Line:
    text = f"{point.title} ({point.status.capitalize()})"
    if point.awaiting_confirmation:
        text += ": awaiting client confirmation"
    return Line(id=f"{point.id}:status", text=text, proof=proof(point.evidence))


def not_needed_lines(project: Project) -> list[Line]:
    titles = {key: find_item(project.project_type, key).title for key in project.not_needed}
    return [
        Line(id=f"{key}:not-needed", text=f"{title}: not needed", proof="Decided by us, not by the client")
        for key, title in titles.items()
    ]


def proof(evidence: Evidence | None) -> str:
    if evidence is None:
        return ""
    if evidence.source == "client_reply":
        return f"Client reply {evidence.reply_code}"
    return f"“{evidence.quote}”"
