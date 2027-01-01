"""Builds the brief. Facts come from Confirmed points only.

The user can reword any line. An edit changes the wording, never the label behind it, and
the brief always says which lines were edited.
"""

from .approval import ApprovalState, approval_states, version_of
from .checklist import find_item
from .done_checks import DoneItem, done_items, words_of
from .models import BriefEdit, Evidence, Model, Point, Project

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
    version: str
    approvals: list[ApprovalState]


def build_brief(project: Project) -> Brief:
    confirmed = [point for point in project.points if point.status == "confirmed"]
    still_open = [point for point in project.points if point.status != "confirmed"]
    wanted = [point for point in confirmed if not point.excluded]
    excluded = [fact(point) for point in confirmed if point.excluded]

    def points_section(title: str) -> Section:
        lines = [fact(point) for point in wanted if SECTION_FOR[point.category] == title]
        return Section(title=title, lines=lines)

    sections = [
        Section(title="Summary", lines=[Line(id="Summary", text=f"{project.project_type.capitalize()} project")]),
        # Each open point stands here once, and nowhere else.
        Section(title="Open points", lines=[open_line(point) for point in still_open]),
        points_section("Deliverables"),
        points_section("Features"),
        Section(title="Not included", lines=excluded + not_needed_lines(project)),
        points_section("Constraints"),
        points_section("Dates"),
        points_section("Responsibilities"),
    ]
    sections = [section for section in sections if section.lines]
    old_edits = apply_edits(sections, project.brief_edits)
    done = done_items(project)
    version = version_of(sections, done)
    return Brief(
        open_count=len(still_open),
        ready_to_quote=not still_open,
        old_edits=old_edits,
        sections=sections,
        done=done,
        version=version,
        approvals=approval_states(project, version, not still_open),
    )


def apply_edits(sections: list[Section], edits: list[BriefEdit]) -> list[BriefEdit]:
    """Put the user's wording in place and return the edits that no longer fit."""
    used = set()
    by_line = {(edit.line_id, edit.before): edit for edit in edits}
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
    text += ": awaiting client confirmation" if point.awaiting_confirmation else ": To be confirmed"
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
