import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.models import Evidence, Point, Project
from app.verify import check_points

BAKERY = (
    "Need a simple, modern bakery website in one month. "
    "Must have a menu page. Maybe online orders. No online payment."
)


def quoted(key, category, title, quote, status, excluded=False):
    return Point(
        key=key, category=category, title=title, status=status, excluded=excluded,
        evidence=Evidence(source="request", quote=quote),
    )


@pytest.fixture
def bakery() -> Project:
    """The bakery request with the points a user would add by hand."""
    return check_points(
        Project(
            original_request=BAKERY,
            project_type="website",
            points=[
                quoted("custom", "feature", "Menu page", "Must have a menu page", "confirmed"),
                quoted("payment", "feature", "Online payment", "No online payment", "confirmed", True),
                quoted("style", "style", "Visual style", "simple, modern", "unclear"),
                quoted("deadline", "date", "Deadline", "in one month", "unclear"),
                quoted("ordering", "feature", "Ordering", "Maybe online orders", "unclear"),
            ],
        )
    )


@pytest.fixture
def client(tmp_path):
    return TestClient(create_app(Settings(), dist=tmp_path / "missing"))


def find(project: Project, key: str) -> Point:
    return next(point for point in project.points if point.key == key)


def count(project: Project, status: str) -> int:
    return sum(point.status == status for point in project.points)
