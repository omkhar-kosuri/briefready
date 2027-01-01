"""Loads the checklists in /catalog and finds what has no client words yet."""

import json
from functools import cache
from pathlib import Path
from typing import Annotated, get_args

from pydantic import Field

from .models import Category, Model, Option, Point, Project, ProjectType

CATALOG_DIR = Path(__file__).resolve().parents[1] / "catalog"

# Every question ends with these two, so the client is never forced to guess.
ALWAYS_OFFERED = [
    Option(letter="X", text="Other (please say what)"),
    Option(letter="N", text="Not sure"),
]

# A request can hold several of these, and each is a wish of its own. An answer to the general
# checklist question would take the place of a wish, so we ask about the client's words instead.
WISHES = {"features", "deliverable"}

# A Missing point only means that nobody has added it. The request may still mention it.
NOT_ADDED = "Not added yet. Check whether the request mentions it."
OLD_CONTENT = "content"
OLD_NOT_ADDED = "The request does not mention this."  # in briefs saved before the words were corrected


class ChecklistItem(Model):
    key: str
    title: str
    category: Category
    required: bool  # required items become "Missing" when nobody mentions them
    priority: int  # 1 is asked first
    question: str
    why_it_matters: str
    options: Annotated[list[Option], Field(min_length=2, max_length=4)]


@cache
def load_checklist(project_type: ProjectType) -> list[ChecklistItem]:
    text = (CATALOG_DIR / f"{project_type}.json").read_text(encoding="utf-8")
    items = [ChecklistItem.model_validate(item) for item in json.loads(text)]
    return sorted(items, key=lambda item: item.priority)


def all_checklists() -> dict[str, list[ChecklistItem]]:
    return {name: load_checklist(name) for name in get_args(ProjectType)}


def find_item(project_type: ProjectType, key: str) -> ChecklistItem | None:
    return next((item for item in load_checklist(project_type) if item.key == key), None)


def add_missing(project: Project) -> None:
    """Add a Missing point for every required item that has no point yet."""
    # A Missing point may be ruled out by the user. A point with client words may not.
    project.points = [
        point for point in project.points if point.status != "missing" or point.key not in project.not_needed
    ]
    for point in project.points:
        if point.status == "missing":
            point.reasons = [NOT_ADDED if reason == OLD_NOT_ADDED else reason for reason in point.reasons]
    mentioned = {point.key for point in project.points if point.status != "missing"}
    # Briefs saved by an older version have one item for text and photos together.
    project.points = [point for point in project.points if point.status != "missing" or point.key != OLD_CONTENT]
    if OLD_CONTENT in mentioned:
        mentioned |= {"text", "photos"}
    # A point the user has just added takes the place of the Missing one.
    project.points = [
        point for point in project.points if point.status != "missing" or point.key not in mentioned
    ]
    # "No flyer" does not say what to make instead.
    present = {point.key for point in project.points if not (point.excluded and point.key in WISHES)}
    if OLD_CONTENT in present:
        present |= {"text", "photos"}
    required = [item for item in load_checklist(project.project_type) if item.required and item.key not in present]
    # The client's words count more: a choice is dropped once the client mentions the item.
    project.not_needed = [item.key for item in required if item.key in project.not_needed]
    for item in required:
        if item.key not in project.not_needed:
            project.points.append(
                Point(
                    key=item.key,
                    category=item.category,
                    title=item.title,
                    status="missing",
                    reasons=[NOT_ADDED],
                )
            )


def give_ids(points: list[Point]) -> None:
    used = [int(point.id[1:]) for point in points if point.id[1:].isdecimal()]
    next_number = max(used, default=0) + 1
    for point in points:
        if not point.id:
            point.id = f"P{next_number}"
            next_number += 1
