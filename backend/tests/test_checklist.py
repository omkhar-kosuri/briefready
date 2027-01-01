import re
from typing import get_args

import pytest

from app.checklist import NOT_ADDED, OLD_NOT_ADDED, add_missing, load_checklist
from app.models import Project, ProjectType

TYPES = get_args(ProjectType)


@pytest.mark.parametrize("project_type", TYPES)
def test_checklist_is_complete(project_type):
    items = load_checklist(project_type)
    assert len({item.key for item in items}) == len(items)
    assert [item.priority for item in items] == list(range(1, len(items) + 1))
    for item in items:
        assert [option.letter for option in item.options] == list("ABCD")[: len(item.options)]


@pytest.mark.parametrize("project_type", TYPES)
def test_extra_work_is_explained_without_days_or_prices(project_type):
    for item in load_checklist(project_type):
        for option in item.options:
            if option.adds_work:
                assert option.consequence and option.scope
                assert not re.search(r"[0-9$₹€£]|\b(days?|weeks?|months?)\b", option.consequence + option.scope)


def test_first_questions_match_the_plan():
    assert load_checklist("website")[0].question == "How should customers order?"
    assert load_checklist("video")[0].question == "How long?"


def test_everything_required_starts_as_missing():
    project = Project(original_request="Please help me with this", project_type="general")
    add_missing(project)
    assert [point.key for point in project.points] == ["deliverable", "deadline", "approver"]
    assert all(point.status == "missing" and point.evidence is None for point in project.points)


def test_missing_never_claims_that_the_request_is_silent():
    """In manual mode nobody has looked for "in one month" yet, so we must not say it is not there."""
    project = Project(original_request="A bakery website in one month", project_type="website")
    add_missing(project)
    deadline = next(point for point in project.points if point.key == "deadline")
    assert deadline.reasons == [NOT_ADDED]
    deadline.reasons = [OLD_NOT_ADDED]  # a brief saved by an older version
    add_missing(project)
    assert deadline.reasons == [NOT_ADDED]
