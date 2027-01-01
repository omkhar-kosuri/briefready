"""Turns a request into checked points with the help of AI."""

from .checklist import find_item
from .llm.base import ExtractedPoint, Extractor
from .masking import mask, restore
from .meaning import VAGUE_LOOK
from .models import MAX_REQUEST, Evidence, Model, Point, Project, ProjectType
from .verify import check_points

MAX_AI_POINTS = 60


class Analysis(Model):
    project: Project
    suggested_type: ProjectType  # the kind of project AI thinks this is


def analyse(project: Project, extractor: Extractor) -> Analysis:
    masked_text, originals = mask(project.original_request)
    extraction = extractor.extract(masked_text, project.project_type)
    project = project.model_copy(deep=True)
    project.points = [
        to_point(found, originals, project) for found in extraction.points[:MAX_AI_POINTS]
    ]
    add_hidden_style(project)
    return Analysis(project=check_points(project), suggested_type=extraction.project_type)


def to_point(found: ExtractedPoint, originals: dict[str, str], project: Project) -> Point:
    """Use as little AI wording as possible: names from our checklist, values from the client."""
    quote = restore(found.quote, originals)[:MAX_REQUEST]
    is_real = bool(quote.strip()) and quote in project.original_request
    item = find_item(project.project_type, found.key)
    title = item.title if item else restore(found.title, originals).strip()
    return Point(
        key=item.key if item else "custom",
        category=item.category if item else found.category,
        title=title[:120] or "Unnamed point",
        # Like in manual mode, the answer to a checklist item is the client's own words.
        # Words the client never wrote must not appear as an answer.
        value=quote if is_real and item and not found.excluded else "",
        status=found.status,
        excluded=found.excluded,
        evidence=Evidence(source="request", quote=quote) if quote.strip() else None,
    )


def add_hidden_style(project: Project) -> None:
    """AI sometimes hides vague words in a clear item, as in "a modern poster".

    Then nobody would ask what "modern" means, so the words become an Unclear point.
    """
    item = find_item(project.project_type, "style")
    if any(point.key == "style" or point.category == "style" for point in project.points):
        return
    for point in project.points:
        quote = point.evidence.quote if point.evidence else ""
        found = list(VAGUE_LOOK.finditer(quote))
        if found and quote in project.original_request and point.category in ("deliverable", "feature"):
            words = quote[found[0].start() : found[-1].end()]
            project.points.append(
                Point(key=item.key if item else "custom", category="style",
                      title=item.title if item else "Style", value=words,
                      status="unclear", evidence=Evidence(source="request", quote=words))
            )
            return
