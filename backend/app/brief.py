"""Builds the brief. Facts come from Confirmed points only."""

from .models import Evidence, Model, Point, Project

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
    text: str
    proof: str = ""


class Section(Model):
    title: str
    lines: list[Line]


class Brief(Model):
    open_count: int
    ready_to_quote: bool
    sections: list[Section]


def build_brief(project: Project) -> Brief:
    confirmed = [point for point in project.points if point.status == "confirmed"]
    still_open = [point for point in project.points if point.status != "confirmed"]
    wanted = [point for point in confirmed if not point.excluded]
    excluded = [point for point in confirmed if point.excluded]

    def section(title: str) -> Section:
        lines = [fact(point) for point in wanted if SECTION_FOR[point.category] == title]
        lines += [
            Line(text=f"{point.title}: {OPEN}")
            for point in still_open
            if SECTION_FOR[point.category] == title
        ]
        return Section(title=title, lines=lines or [Line(text=OPEN)])

    summary = (
        f"{project.project_type.capitalize()} project. "
        f"{len(confirmed)} confirmed, {len(still_open)} still open."
    )
    work = [point for point in wanted if point.category in ("deliverable", "feature")]
    sections = [
        Section(title="Summary", lines=[Line(text=summary)]),
        section("Deliverables"),
        section("Features"),
        Section(title="Not included", lines=[fact(p) for p in excluded] or [Line(text="Nothing confirmed")]),
        section("Constraints"),
        section("Dates"),
        section("Responsibilities"),
        Section(title="Open points", lines=[open_line(p) for p in still_open] or [Line(text="None")]),
        Section(title="Checklist", lines=[fact(p) for p in work] or [Line(text=OPEN)]),
    ]
    return Brief(open_count=len(still_open), ready_to_quote=not still_open, sections=sections)


def fact(point: Point) -> Line:
    text = f"{point.title}: {point.value}" if point.value else point.title
    return Line(text=text, proof=proof(point.evidence))


def open_line(point: Point) -> Line:
    text = f"{point.title} ({point.status.capitalize()})"
    if point.awaiting_confirmation:
        text += ": awaiting client confirmation"
    return Line(text=text, proof=proof(point.evidence))


def proof(evidence: Evidence | None) -> str:
    if evidence is None:
        return ""
    if evidence.source == "client_reply":
        return f"Client reply {evidence.reply_code}"
    return f"“{evidence.quote}”"
