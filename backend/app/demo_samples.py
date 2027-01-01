"""The made-up clients in every new demo. They are built with the real rules, not written by hand."""

from .models import Category, Evidence, Point, Project, ProjectType, Status
from .questions import ask_next
from .replies import preview_reply
from .verify import check_points

DEVELOPER = "Sam Rivera"

Sample = tuple[str, str, str, Project]  # client, contact, project name, project


def quoted(
    key: str, category: Category, title: str, quote: str, status: Status = "unclear", excluded: bool = False
) -> Point:
    return Point(
        key=key, category=category, title=title, status=status, excluded=excluded,
        evidence=Evidence(source="request", quote=quote),
    )


def project(kind: ProjectType, request: str, points: list[Point]) -> Project:
    return check_points(Project(original_request=request, project_type=kind, points=points))


def answered(before: Project, reply: str) -> Project:
    return check_points(preview_reply(before, reply).project)


def sample_clients() -> list[Sample]:
    bakery = project(
        "website",
        "Need a simple, modern bakery website in one month. Must have a menu page. Maybe online orders. No online payment.",
        [
            quoted("custom", "feature", "Menu page", "Must have a menu page", "confirmed"),
            quoted("payment", "feature", "Online payment", "No online payment", "confirmed", excluded=True),
            quoted("style", "style", "Visual style", "simple, modern"),
            quoted("deadline", "date", "Deadline", "in one month"),
            quoted("ordering", "feature", "Ordering", "Maybe online orders"),
        ],
    )
    reel = project(
        "video",
        "Make a cinematic reel for our gym quickly. Use trending music. It is for phones.",
        [
            quoted("style", "style", "Visual style", "cinematic"),
            quoted("deadline", "date", "Deadline", "quickly"),
            quoted("music", "feature", "Music", "Use trending music"),
        ],
    )
    # Under 15 s, and filming, which adds work. The next set asks for a clear yes.
    reel = ask_next(answered(ask_next(reel), "S1: 1A 2C"))
    flyer = project(
        "general",
        "We need something that helps parents find our maths classes. It should look friendly. Maybe also a poster.",
        [
            quoted("style", "style", "Look", "It should look friendly"),
            quoted("custom", "deliverable", "Poster", "Maybe also a poster"),
        ],
    )
    return [
        ("Sunrise Bakery", "Meera Shah", "Bakery website", ask_next(bakery)),
        ("Pulse Gym", "Leo Martins", "Gym reel", reel),
        ("Bright Maths Club", "Aisha Khan", "Material for parents", flyer),
    ]
